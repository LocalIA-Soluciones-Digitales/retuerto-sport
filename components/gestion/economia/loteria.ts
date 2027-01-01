// Cuentas de lotería: qué se debe de cada talonario y cómo va cada sorteo. Puro: se usa en servidor y navegador.
import { diaMadrid, sumarDias } from '@/lib/gestion/formato';
import { diasEntre } from './apuntes';

export interface ResumenSorteo {
  id: string; nombre: string; numero: string; fecha_sorteo: string; formato: 'participacion' | 'decimo';
  precio_centimos: number; juega_centimos: number; unidades_total: number; venta_online: boolean; activo: boolean;
  premio_centimos: number | null; asignadas: number; cobrado_talonarios_centimos: number; talonarios_sin_liquidar: number;
  vendidas_pedidos: number; pagadas_pedidos: number; pendiente_pedidos_centimos: number; disponibles: number;
  recaudacion_prevista_centimos: number; beneficio_previsto_centimos: number;
}
export interface Talonario {
  id: string; sorteo_id: string; responsable: string; jugador_id: string | null; familia_id: string | null; unidades: number; devueltas: number;
  cobrado_centimos: number; entregado: string; liquidado: boolean; notas?: string | null; [k: string]: unknown;
}
export type EstadoPedido = 'reservado' | 'pagado' | 'entregado' | 'cancelado';
export interface Pedido {
  id: string; sorteo_id: string; familia_id: string | null; nombre: string; telefono: string | null; unidades: number; importe_centimos: number;
  estado: EstadoPedido; canal: 'online' | 'club'; created_at: string; [k: string]: unknown;
}

export const unidad = (f: ResumenSorteo['formato'], n = 2) => (f === 'decimo' ? (n === 1 ? 'décimo' : 'décimos') : n === 1 ? 'participación' : 'participaciones');

/** Otro número para el mismo sorteo: se copia todo menos el número, las unidades y la venta en «Mi club». */
export const otroNumero = (x: Pick<ResumenSorteo, 'nombre' | 'fecha_sorteo' | 'formato' | 'precio_centimos' | 'juega_centimos'>) =>
  ({ nombre: x.nombre, fecha_sorteo: x.fecha_sorteo, formato: x.formato, precio_centimos: x.precio_centimos, juega_centimos: x.juega_centimos });

/** Lo que debe un talonario: lo no devuelto, a su precio, menos lo ya entregado. */
export function cuentaTalonario(t: Pick<Talonario, 'unidades' | 'devueltas' | 'cobrado_centimos'>, precio: number) {
  const vendidas = t.unidades - t.devueltas, total = vendidas * precio;
  return { vendidas, total, debe: Math.max(0, total - t.cobrado_centimos), sobra: Math.max(0, t.cobrado_centimos - total) };
}

export type Situacion = 'nada' | 'parte' | 'cerrar' | 'liquidado';
export function situacionDe(t: Talonario, precio: number): Situacion {
  if (t.liquidado) return 'liquidado';
  return cuentaTalonario(t, precio).debe === 0 ? 'cerrar' : t.cobrado_centimos > 0 ? 'parte' : 'nada';
}

/** El próximo sorteo activo; si no queda ninguno por jugar, el último. */
export function sorteoInicial<T extends Pick<ResumenSorteo, 'activo' | 'fecha_sorteo'>>(sorteos: readonly T[], hoy: string): T | undefined {
  const porFecha = [...sorteos].sort((a, b) => a.fecha_sorteo.localeCompare(b.fecha_sorteo));
  return porFecha.find(s => s.activo && s.fecha_sorteo >= hoy) ?? porFecha.filter(s => s.activo).at(-1) ?? porFecha.at(-1);
}

/** Dinero de un sorteo. Un talonario liquidado ya no debe nada, aunque se cerrara con menos dinero. */
export function dineroSorteo(x: ResumenSorteo, talonarios: readonly Talonario[], pedidos: readonly Pedido[]) {
  const deTalonarios = talonarios.reduce((n, t) => n + t.cobrado_centimos, 0);
  const dePedidos = pedidos.filter(p => p.estado === 'pagado' || p.estado === 'entregado').reduce((n, p) => n + p.importe_centimos, 0);
  const debenTalonarios = talonarios.filter(t => !t.liquidado).reduce((n, t) => n + cuentaTalonario(t, x.precio_centimos).debe, 0);
  const debenPedidos = pedidos.filter(p => p.estado === 'reservado').reduce((n, p) => n + p.importe_centimos, 0);
  const colocadas = x.asignadas + x.vendidas_pedidos;
  return { deTalonarios, dePedidos, cobrado: deTalonarios + dePedidos, debenTalonarios, debenPedidos, porCobrar: debenTalonarios + debenPedidos, colocadas, juega: colocadas * x.juega_centimos };
}

/** Unidades colocadas en cada una de las últimas `n` semanas (talonarios por entrega, pedidos por compra). */
export function porSemanas(x: ResumenSorteo, talonarios: readonly Talonario[], pedidos: readonly Pedido[], hoy: string, n = 8) {
  const fin = hoy > x.fecha_sorteo ? x.fecha_sorteo : hoy;
  return Array.from({ length: n }, (_, i) => {
    const hasta = sumarDias(fin, -7 * (n - 1 - i)), desde = sumarDias(hasta, -6), dentro = (d: string) => d >= desde && d <= hasta;
    return {
      desde, hasta,
      talonarios: talonarios.filter(t => dentro(t.entregado)).reduce((s, t) => s + t.unidades - t.devueltas, 0),
      pedidos: pedidos.filter(p => p.estado !== 'cancelado' && dentro(diaMadrid(new Date(p.created_at)))).reduce((s, p) => s + p.unidades, 0),
    };
  });
}

export const haceDias = (d: string, hoy: string) => { const n = diasEntre(d, hoy); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`; };
