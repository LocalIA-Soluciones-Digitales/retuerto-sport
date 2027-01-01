import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { euros, fechaHora } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Registro de cambios' };

interface Entrada {
  id: number; at: string; email: string | null; tabla: string; accion: 'insert' | 'update' | 'delete' | 'ver';
  registro_id: string | null; antes: Record<string, unknown> | null; despues: Record<string, unknown> | null;
}

const EXTRA: Record<string, string> = {
  fisio_citas: 'Citas de fisio', fisio_notas: 'Notas clínicas', fisio_fichas: 'Fichas clínicas', lesiones: 'Lesiones', espacio_reservas: 'Reservas de instalaciones',
  entrenamientos: 'Entrenamientos', asistencia: 'Asistencia', tienda_lineas: 'Líneas de pedido', staff: 'Usuarios del panel',
  staff_roles: 'Roles', ajustes: 'Ajustes', inscripciones: 'Inscripciones', notificaciones: 'Notificaciones',
};
const NOMBRE_TABLA: Record<string, string> = { ...Object.fromEntries(Object.values(RECURSOS).map(r => [r.tabla, r.plural])), ...EXTRA };
const ACCION = { insert: ['Alta', 'ok'], update: ['Cambio', 'info'], delete: ['Baja', 'error'], ver: ['Consulta', 'neutro'] } as const;
const IGNORAR = new Set(['id', 'created_at', 'updated_at', 'created_by', 'updated_by']);

const corto = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
};
const etiqueta = (tabla: string, campo: string) => {
  const r = Object.values(RECURSOS).find(x => x.tabla === tabla);
  const c = r?.campos.find(x => x.clave === campo);
  return c?.etiqueta.replace(/ \(€\)$/, '') ?? campo.replace(/_centimos$/, '').replace(/_id$/, '').replace(/_/g, ' ');
};

/** Los importes se guardan en céntimos: aquí se leen en euros. */
const valor = (campo: string, v: unknown) => campo.endsWith('_centimos') && (typeof v === 'number' || typeof v === 'string') ? euros(v) : corto(v);

/** Resumen legible de qué cambió. */
function Cambios({ e }: { e: Entrada }) {
  if (!e.antes && !e.despues) return <span className={`${ui.badge} ${ui.neutro}`}>Datos protegidos</span>;
  if (e.accion === 'update' && e.antes && e.despues) {
    const campos = Object.keys(e.despues).filter(k => !IGNORAR.has(k) && JSON.stringify(e.antes![k]) !== JSON.stringify(e.despues![k]));
    if (!campos.length) return <span className={ui.muted}>Sin cambios visibles</span>;
    return <ul style={{ margin: 0, paddingLeft: 16 }}>{campos.slice(0, 6).map(k => <li key={k}>
      <span className={ui.strong}>{etiqueta(e.tabla, k)}</span>: <span className={ui.muted}><s>{valor(k, e.antes![k])}</s></span> → {valor(k, e.despues![k])}
    </li>)}{campos.length > 6 && <li className={ui.muted}>y {campos.length - 6} más</li>}</ul>;
  }
  const fila = e.despues ?? e.antes ?? {};
  const titulo = ['nombre', 'concepto', 'titulo', 'email', 'clave'].map(k => fila[k]).find(Boolean);
  const importe = typeof fila.importe_centimos === 'number' ? ` · ${euros(fila.importe_centimos)}` : '';
  return <span>{titulo ? corto(titulo) : <span className={ui.muted}>Registro {e.registro_id?.slice(0, 8) ?? ''}</span>}{importe}</span>;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tabla?: string; quien?: string; ver?: string }> }) {
  await exigirSeccion('/gestion/auditoria');
  const q = await searchParams;
  const tabla = q.tabla && /^[a-z_]+$/.test(q.tabla) ? q.tabla : '';
  const filtros: Record<string, unknown> = tabla ? { tabla } : {};
  const { data, error } = await rpc<Entrada[]>('retuerto_admin_listar', { p_tabla: 'auditoria', p_filtros: filtros, p_limite: 300 });
  const quien = (q.quien ?? '').trim().toLowerCase();
  const filas = (data ?? []).filter(e => !quien || (e.email ?? '').toLowerCase().includes(quien));
  const ver = Math.min(300, Math.max(50, Number(q.ver) || 50));
  const mostradas = filas.slice(0, ver);
  const masHref = `?${new URLSearchParams({ ...(tabla ? { tabla } : {}), ...(quien ? { quien: q.quien!.trim() } : {}), ver: String(ver + 50) })}`;
  const tablas = Object.entries(NOMBRE_TABLA).sort((a, b) => a[1].localeCompare(b[1], 'es'));

  return <div className={ui.page}>
    <Cabecera titulo="Registro de cambios" sub="Quién cambió qué y cuándo en el panel. Los datos de salud no se guardan aquí: solo consta que hubo un cambio." />
    <form className={ui.toolbar} method="get">
      <label className="sr-only" htmlFor="f-tabla">Sección</label>
      <select id="f-tabla" name="tabla" className={ui.select} style={{ width: 'auto', maxWidth: 280 }} defaultValue={tabla}>
        <option value="">Todas las secciones</option>
        {tablas.map(([t, n]) => <option key={t} value={t}>{n}</option>)}
      </select>
      <label className="sr-only" htmlFor="f-quien">Persona</label>
      <input id="f-quien" name="quien" className={ui.input} style={{ flex: '1 1 220px', width: 'auto', maxWidth: 360 }} type="search" placeholder="Correo de quien hizo el cambio" defaultValue={q.quien ?? ''} />
      <button type="submit" className={ui.btnSec}>Filtrar</button>
    </form>
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>
      : !filas.length ? <p className={ui.empty}>No hay cambios registrados{tabla || quien ? ' con estos filtros' : ''}.</p>
      : <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr><th scope="col">Cuándo</th><th scope="col">Quién</th><th scope="col">Sección</th><th scope="col">Qué</th><th scope="col">Detalle</th></tr></thead>
        <tbody>{mostradas.map(e => {
          const [txt, tono] = ACCION[e.accion] ?? [e.accion, 'neutro'];
          return <tr key={e.id}>
            <td className={ui.nowrap}>{fechaHora(e.at)}</td>
            <td data-label="Quién">{e.email ?? <span className={ui.muted}>Sistema</span>}</td>
            <td data-label="Sección">{NOMBRE_TABLA[e.tabla] ?? e.tabla}</td>
            <td data-label="Qué"><span className={`${ui.badge} ${ui[tono]}`}>{txt}</span></td>
            <td data-label="Detalle" className={ui.ancho} style={{ minWidth: 220 }}><Cambios e={e} /></td>
          </tr>;
        })}</tbody>
      </table></div>}
    {filas.length > ver && <p className={ui.toolbar}><span className={ui.muted}>Ves {mostradas.length} de {filas.length} cambios.</span><Link className={`${ui.btnSec} ${ui.small}`} href={masHref} scroll={false}>Ver 50 más</Link></p>}
    {ver >= 300 && filas.length >= 300 && <p className={ui.help}>Se muestran los 300 cambios más recientes. Filtra por sección para ver más atrás.</p>}
  </div>;
}
