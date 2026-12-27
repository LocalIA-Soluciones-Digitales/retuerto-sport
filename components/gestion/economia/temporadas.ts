import { diaMadrid, temporadaDe } from '@/lib/gestion/formato';

/** Temporada actual y las dos anteriores ('2026-2027', '2025-2026', '2024-2025'). */
export function temporadasRecientes(n = 3): string[] {
  const actual = temporadaDe(diaMadrid());
  const y = Number(actual.slice(0, 4));
  return Array.from({ length: n }, (_, i) => `${y - i}-${y - i + 1}`);
}

/** Valida una temporada pedida por la URL; si no es válida, la actual. */
export function temporadaValida(pedida: string | undefined): string {
  const lista = temporadasRecientes(6);
  return pedida && /^\d{4}-\d{4}$/.test(pedida) && Number(pedida.slice(5)) === Number(pedida.slice(0, 4)) + 1 && lista.includes(pedida) ? pedida : lista[0]!;
}

/** Fechas que abarca una temporada (1 de julio a 30 de junio). */
export function rangoTemporada(t: string) {
  const y = Number(t.slice(0, 4));
  return { desde: `${y}-07-01`, hasta: `${y + 1}-06-30` };
}
