// Agrupación de apuntes y cargos para leerlos de un vistazo. Puro: se usa en servidor y navegador.

/** «Cuota 2026-27 · Ane» → «Cuota 2026-27»: lo que comparten todos los cargos de una misma emisión. */
export function conceptoBase(concepto: string): string {
  if (/^(Fisioterapia|Lotería|Tienda)/.test(concepto)) return concepto.split(' · ')[0]!;
  const i = concepto.lastIndexOf(' · ');
  return i > 0 ? concepto.slice(0, i) : concepto;
}

export interface Apunte {
  id: string; fecha: string; tipo: 'ingreso' | 'gasto'; concepto: string; importe_centimos: number;
  categoria_id: string | null; cuenta_id: string | null; tercero: string | null; documento: string | null;
  cargo_id: string | null; conciliado: boolean; notas?: string | null; [k: string]: unknown;
}

export type LineaApunte = { tipo: 'uno'; apunte: Apunte } | { tipo: 'varios'; id: string; concepto: string; apuntes: Apunte[]; total: number };

export const conSigno = (a: Apunte) => (a.tipo === 'ingreso' ? a.importe_centimos : -a.importe_centimos);
export const sumar = <T extends { importe_centimos: number }>(l: readonly T[]) => l.reduce((s, x) => s + Number(x.importe_centimos), 0);

/** Apuntes de un día: los cobros automáticos del mismo concepto (2 o más) van en una sola línea desplegable. */
export function lineasDelDia(apuntes: Apunte[]): LineaApunte[] {
  const grupos = new Map<string, Apunte[]>();
  for (const a of apuntes) {
    const k = a.cargo_id ? `${a.categoria_id}|${a.cuenta_id}|${conceptoBase(a.concepto)}` : a.id;
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }
  return [...grupos.values()].flatMap((l): LineaApunte[] => l.length >= 2
    ? [{ tipo: 'varios', id: `v${l[0]!.id}`, concepto: conceptoBase(l[0]!.concepto), apuntes: l, total: l.reduce((s, a) => s + conSigno(a), 0) }]
    : l.map(apunte => ({ tipo: 'uno', apunte })));
}

/** Los doce meses de una temporada ('2026-2027' → '2026-07' … '2027-06'). */
export const mesesTemporada = (t: string) => Array.from({ length: 12 }, (_, i) => {
  const m = ((i + 6) % 12) + 1;
  return `${Number(t.slice(0, 4)) + (i >= 6 ? 1 : 0)}-${String(m).padStart(2, '0')}`;
});

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mesLargo = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const mesCorto = (m: string) => MESES[Number(m.slice(5, 7)) - 1]!.slice(0, 3);

/** Días que pasan desde `a` hasta `b` ('YYYY-MM-DD'); negativo si `a` es posterior. */
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

export type Urgencia = 'grave' | 'medio' | 'leve' | 'aldia';
export const urgenciaDe = (vence: string | null, hoy: string): Urgencia => {
  const d = vence ? diasEntre(vence, hoy) : 0;
  return d > 60 ? 'grave' : d > 30 ? 'medio' : d > 0 ? 'leve' : 'aldia';
};

export const cuando = (vence: string | null, hoy: string) => {
  if (!vence) return 'Sin fecha de vencimiento';
  const d = diasEntre(vence, hoy);
  const n = Math.abs(d);
  const t = `${n} ${n === 1 ? 'día' : 'días'}`;
  return d === 0 ? 'Vence hoy' : d > 0 ? `Venció hace ${t}` : `Vence en ${t}`;
};

/** Teléfono para wa.me: solo cifras y, si es un número español sin prefijo, con el 34. Null si no es válido. */
export function telefonoWhatsapp(t: string | null): string | null {
  const c = (t ?? '').replace(/\D/g, '').replace(/^00/, '');
  return c.length === 9 ? `34${c}` : c.length > 9 && c.length <= 15 ? c : null;
}
