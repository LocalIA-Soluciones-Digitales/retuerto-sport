import 'server-only';
import Stripe from 'stripe';

/** Cliente de Stripe. null sin STRIPE_SECRET_KEY: el pago online queda desactivado. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}

export const pagosOnlineActivos = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);

// Stripe limita cada valor de metadata a 500 caracteres: los ids de los cargos
// van repartidos en claves c0, c1… separados por comas (13 uuid por clave).
const POR_CLAVE = 13;

export function idsEnMetadata(prefijo: string, ids: string[]): Record<string, string> {
  const res: Record<string, string> = {};
  for (let i = 0; i * POR_CLAVE < ids.length; i++) res[`${prefijo}${i}`] = ids.slice(i * POR_CLAVE, (i + 1) * POR_CLAVE).join(',');
  return res;
}

export function idsDesdeMetadata(prefijo: string, metadata: Record<string, string> | null | undefined): string[] {
  if (!metadata) return [];
  return Object.keys(metadata)
    .filter(k => new RegExp(`^${prefijo}\\d+$`).test(k))
    .sort((a, b) => Number(a.slice(prefijo.length)) - Number(b.slice(prefijo.length)))
    .flatMap(k => metadata[k]!.split(',').filter(Boolean));
}
