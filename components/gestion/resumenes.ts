// Cuentas y estados de las pantallas de gestión. Puro: se usa en servidor y navegador.
import web from '@/content/patrocinadores.json';
import { diasEntre } from './economia/apuntes';

/* ------------------------------------------------------------------ Tienda */
export type EstadoTienda = 'pendiente_pago' | 'pagado' | 'preparado' | 'entregado' | 'cancelado';
export interface PedidoTienda { id: string; familia_id: string; jugador_id: string | null; estado: EstadoTienda; total_centimos: number; notas: string | null; created_at: string; [k: string]: unknown }
export interface LineaTienda { id: string; pedido_id: string; producto_id: string | null; nombre: string; talla: string | null; personalizacion: string | null; cantidad: number; precio_centimos: number }

/** El paso que toca a un pedido. El pago no es un paso a mano: lo confirma el cobro del cargo. */
export const siguientePaso = (e: EstadoTienda): EstadoTienda | null => e === 'pagado' ? 'preparado' : e === 'preparado' ? 'entregado' : null;

const ORDEN_TALLAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
export const ordenTalla = (a: string, b: string) => {
  const n = (t: string) => { const i = ORDEN_TALLAS.indexOf(t.toUpperCase()); return i >= 0 ? 1000 + i : Number.isFinite(Number(t)) ? Number(t) : 2000; };
  return n(a) - n(b) || a.localeCompare(b, 'es', { numeric: true });
};

export interface PorPreparar { producto: string; total: number; tallas: { talla: string; cantidad: number; nombres: string[] }[] }
/** Lo que hay que sacar del almacén para los pedidos pagados: por producto y talla, con lo que lleva estampado. */
export function porPreparar(pedidos: PedidoTienda[], lineas: LineaTienda[]): PorPreparar[] {
  const pagados = new Set(pedidos.filter(p => p.estado === 'pagado').map(p => p.id));
  const m = new Map<string, Map<string, { cantidad: number; nombres: Map<string, number> }>>();
  for (const l of lineas) {
    if (!pagados.has(l.pedido_id)) continue;
    const tallas = m.get(l.nombre) ?? new Map<string, { cantidad: number; nombres: Map<string, number> }>();
    const k = l.talla ?? 'Única', t = tallas.get(k) ?? { cantidad: 0, nombres: new Map<string, number>() };
    t.cantidad += l.cantidad;
    if (l.personalizacion) t.nombres.set(l.personalizacion, (t.nombres.get(l.personalizacion) ?? 0) + l.cantidad);
    m.set(l.nombre, tallas.set(k, t));
  }
  return [...m].map(([producto, t]) => ({ producto, total: [...t.values()].reduce((a, x) => a + x.cantidad, 0), tallas: [...t].map(([talla, x]) => ({ talla, cantidad: x.cantidad, nombres: [...x.nombres].map(([n, c]) => c > 1 ? `${n} ×${c}` : n) })).sort((a, b) => ordenTalla(a.talla, b.talla)) }))
    .sort((a, b) => b.total - a.total || a.producto.localeCompare(b.producto, 'es'));
}

/* ------------------------------------------------------------------ Patrocinio */
export type EstadoPatrocinio = 'activo' | 'negociando' | 'vencido' | 'baja';
export interface Patrocinador {
  id: string; nombre: string; contacto: string | null; email: string | null; telefono: string | null; importe_centimos: number;
  inicio: string | null; fin: string | null; contraprestaciones: string | null; estado: EstadoPatrocinio; notas: string | null; [k: string]: unknown;
}
/** Un acuerdo activo con la fecha pasada está vencido aunque nadie lo haya cambiado. */
export const estadoPatrocinio = (p: Pick<Patrocinador, 'estado' | 'fin'>, hoy: string): EstadoPatrocinio => p.estado === 'activo' && p.fin && p.fin < hoy ? 'vencido' : p.estado;

/** Parte del acuerdo que ya ha pasado (0–1), o null si no tiene fechas. */
export function avancePeriodo(inicio: string | null, fin: string | null, hoy: string): number | null {
  if (!inicio || !fin || fin <= inicio) return null;
  return Math.min(1, Math.max(0, diasEntre(inicio, hoy) / diasEntre(inicio, fin)));
}

const plano = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Ficha en la web pública (logo y enlace) del patrocinador con ese nombre. */
export function enLaWeb(nombre: string) {
  const n = plano(nombre);
  return n ? web.sponsors.find(s => plano(s.name) === n || plano(s.name).split(' ')[0] === n.split(' ')[0]) ?? null : null;
}

/* ------------------------------------------------------------------ Documentos y certificados */
export type Vigencia = 'falta' | 'caducado' | 'pronto' | 'bien';
/** Estado de una fecha de caducidad: «pronto» son 30 días o menos. */
export const vigencia = (caduca: string | null | undefined, hoy: string): Vigencia =>
  !caduca ? 'falta' : caduca < hoy ? 'caducado' : diasEntre(hoy, caduca) <= 30 ? 'pronto' : 'bien';

export interface Documento { id: string; jugador_id: string; tipo: string; estado: 'pendiente' | 'entregado' | 'validado' | 'rechazado'; caduca: string | null; notas: string | null; [k: string]: unknown }
export type SituacionDoc = 'caducado' | 'rechazado' | 'pronto' | 'pendiente' | 'revisar' | 'bien';
export function situacionDoc(d: Pick<Documento, 'estado' | 'caduca'>, hoy: string): SituacionDoc {
  if (d.estado === 'rechazado') return 'rechazado';
  const v = vigencia(d.caduca, hoy);
  if (v === 'caducado') return 'caducado';
  if (d.estado === 'pendiente') return 'pendiente';
  if (v === 'pronto') return 'pronto';
  return d.estado === 'entregado' ? 'revisar' : 'bien';
}

/* ------------------------------------------------------------------ Agenda por días */
/** Agrupa por día de Madrid, conservando el orden. */
export function porDias<T>(lista: T[], dia: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const x of lista) m.set(dia(x), [...(m.get(dia(x)) ?? []), x]);
  return [...m];
}

export const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-ES', { useGrouping: 'always' })} ${n === 1 ? uno : varios}`;
