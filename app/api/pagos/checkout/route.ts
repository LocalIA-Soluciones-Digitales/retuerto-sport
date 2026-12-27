import { NextResponse } from 'next/server';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { getStripe, idsEnMetadata } from '@/lib/gestion/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ParaPago {
  familia_id: string;
  cargos: { id: string; concepto: string; importe_centimos: number }[];
}

/**
 * Crea la sesión de Stripe Checkout para los cargos elegidos por la familia.
 * Los importes salen de Postgres con la sesión del propio usuario (solo sus
 * cargos pendientes), nunca del navegador. El pago se confirma SOLO en el webhook.
 */
export async function POST(request: Request) {
  const { ids } = (await request.json().catch(() => ({}))) as { ids?: unknown };
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || !ids.every(id => typeof id === 'string' && UUID.test(id))) {
    return NextResponse.json({ error: 'Selección no válida' }, { status: 400 });
  }
  const stripe = getStripe();
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return NextResponse.json({ error: 'El pago online todavía no está activo' }, { status: 503 });

  const { data, error } = await rpc<ParaPago>('retuerto_portal_cargos_para_pago', { p_ids: [...new Set(ids as string[])] });
  if (error || !data) return NextResponse.json({ error: mensajeError(error) || 'No se ha podido preparar el pago' }, { status: error?.code === '42501' ? 403 : 409 });

  const sitio = (process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin).replace(/\/$/, '');
  const metadata = { familia_id: data.familia_id, ...idsEnMetadata('c', data.cargos.map(c => c.id)) };
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    locale: 'es',
    line_items: data.cargos.map(c => ({
      quantity: 1,
      price_data: { currency: 'eur', unit_amount: c.importe_centimos, product_data: { name: c.concepto.slice(0, 250) } },
    })),
    metadata,
    payment_intent_data: { metadata, description: 'SD Retuerto Sport · pagos de la familia' },
    success_url: `${sitio}/mi-club/pagos?pago=ok`,
    cancel_url: `${sitio}/mi-club/pagos?pago=cancelado`,
  });
  return NextResponse.json({ url: session.url });
}
