import 'server-only';
import { refsDe, type Recurso, type TablaOpciones } from './recursos';
import { mensajeError, rpc } from './rpc';

export interface Opcion {
  id: string;
  label: string;
  grupo?: string;
  [k: string]: unknown;
}
export type Opciones = Partial<Record<TablaOpciones, Opcion[]>>;

/** Opciones (id + etiqueta) para los desplegables. */
export async function opciones(tablas: readonly TablaOpciones[]): Promise<Opciones> {
  const pares = await Promise.all(tablas.map(async t => [t, (await rpc<Opcion[]>('retuerto_admin_opciones', { p_tabla: t })).data ?? []] as const));
  return Object.fromEntries(pares);
}

/** Filas de una tabla + opciones de sus referencias, para el editor genérico. */
export async function cargarRecurso(r: Recurso, filtros: Record<string, unknown> = {}, limite = 5000) {
  const [filas, ops] = await Promise.all([
    rpc<Record<string, unknown>[]>('retuerto_admin_listar', { p_tabla: r.tabla, p_filtros: filtros, p_limite: limite }),
    opciones(refsDe(r)),
  ]);
  return { filas: filas.data ?? [], opciones: ops, error: filas.error ? mensajeError(filas.error) : null };
}
