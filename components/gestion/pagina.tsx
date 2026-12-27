import 'server-only';
import { cargarRecurso } from '@/lib/gestion/datos';
import { RECURSOS, type ClaveRecurso } from '@/lib/gestion/recursos';
import { tieneRol } from '@/lib/gestion/roles';
import type { Sesion } from '@/lib/gestion/sesion';
import { EditorRecurso } from './recurso';
import ui from './ui.module.css';

export function Cabecera({ titulo, sub, children }: { titulo: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return <header className={ui.head}>
    <div><h1 className={ui.title}>{titulo}</h1>{sub && <p className={ui.sub}>{sub}</p>}</div>
    {children && <div className={ui.actions}>{children}</div>}
  </header>;
}

/** Sección con el editor genérico de un recurso (carga en el servidor). */
export async function SeccionRecurso({ clave, sesion, filtros, fijos, columnas, titulo, vacio, filtroInicial }: {
  clave: ClaveRecurso; sesion: Sesion; filtros?: Record<string, unknown>; fijos?: Record<string, unknown>;
  columnas?: string[]; titulo?: string; vacio?: string; filtroInicial?: string;
}) {
  const r = RECURSOS[clave];
  const { filas, opciones, error } = await cargarRecurso(r, filtros);
  return <EditorRecurso recurso={r} filas={filas} opciones={opciones} error={error} fijos={fijos} columnas={columnas} vacio={vacio}
    titulo={titulo} filtroInicial={filtroInicial} puedeEscribir={tieneRol(sesion.roles, r.escribir, 'estricta' in r && r.estricta)} />;
}

/** Puede escribir en un recurso (para mostrar botones). */
export const puedeEscribir = (sesion: Sesion, clave: ClaveRecurso) => {
  const r = RECURSOS[clave];
  return tieneRol(sesion.roles, r.escribir, 'estricta' in r && r.estricta);
};
