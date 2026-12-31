import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { enviarDespues } from '@/lib/avisos/enviar';
import { rpcServicio } from '@/lib/gestion/rpc';
import { getStripe, idsDesdeMetadata } from '@/lib/gestion/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook de Stripe: ÚNICA vía que confirma un pago. Verifica la firma y marca
 * los cargos con la RPC de servicio, que comprueba que el importe cobrado
 * coincide con lo pendiente y es idempotente (Stripe puede reenviar eventos).
 * Eventos: checkout.session.completed y checkout.session.async_payment_succeeded.
 */
export async function POST(request: Request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;
  const firma = request.headers.get('stripe-signature');
  const stripe = getStripe();
  if (!secreto || !firma || !stripe) return NextResponse.json({ error: 'Webhook no configurado' }, { status: 503 });

  let evento: Stripe.Event;
  try {
    evento = stripe.webhooks.constructEvent(await request.text(), firma, secreto);
  } catch {
    return NextResponse.json({ error: 'Firma inválida' }, { status: 400 });
  }

  if (evento.type === 'checkout.session.completed' || evento.type === 'checkout.session.async_payment_succeeded') {
    const s = evento.data.object as Stripe.Checkout.Session;
    const ids = idsDesdeMetadata('c', s.metadata);
    if (s.payment_status !== 'paid' || !ids.length) return NextResponse.json({ received: true });
    const { error } = await rpcServicio('retuerto_servicio_marcar_pagados', {
      p_ids: ids, p_stripe_session: s.id, p_importe_centimos: s.amount_total ?? 0,
    });
    if (error) {
      // 500 → Stripe reintenta. El detalle queda en los logs del servidor.
      console.error('[stripe webhook]', s.id, error.message);
      return NextResponse.json({ error: 'No se pudo registrar el pago' }, { status: 500 });
    }
    enviarDespues();
  }
  return NextResponse.json({ received: true });
}
