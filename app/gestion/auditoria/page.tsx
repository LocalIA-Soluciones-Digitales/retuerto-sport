import type { Metadata } from 'next';
import Link from 'next/link';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import s from '@/components/gestion/admin/admin.module.css';
import { conColor } from '@/components/gestion/color';
import ls from '@/components/gestion/listas.module.css';
import { Cabecera } from '@/components/gestion/pagina';
import { plural, porDias } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, euros, fechaCorta, hora, sumarDias } from '@/lib/gestion/formato';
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
const ACCION = {
  insert: { texto: 'Añadido', color: '#157a43', Icono: Plus }, update: { texto: 'Cambiado', color: '#1763c6', Icono: Pencil },
  delete: { texto: 'Borrado', color: '#c62828', Icono: Trash2 }, ver: { texto: 'Consultado', color: '#64748b', Icono: Eye },
} as const;
const IGNORAR = new Set(['id', 'created_at', 'updated_at', 'created_by', 'updated_by']);

const corto = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  const t = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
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
    return <ul>{campos.slice(0, 6).map(k => <li key={k}>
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

  const dias = porDias(mostradas, e => diaMadrid(new Date(e.at))), hoy = diaMadrid(), ayer = sumarDias(hoy, -1);

  return <div className={ui.page}>
    <Cabecera titulo="Registro de cambios" sub="Quién cambió qué y cuándo en el panel. Los datos de salud no se guardan aquí: solo consta que hubo un cambio." />
    <form className={ls.barra} method="get">
      <select name="tabla" aria-label="Sección" className={`${ui.select} ${ls.select}`} defaultValue={tabla}>
        <option value="">Todas las secciones</option>
        {tablas.map(([t, n]) => <option key={t} value={t}>{n}</option>)}
      </select>
      <label className={ui.search}><Search size={16} aria-hidden /><input name="quien" className={ui.input} type="search" aria-label="Persona" placeholder="Correo de quien hizo el cambio" defaultValue={q.quien ?? ''} /></label>
      <button type="submit" className={ui.btnSec}>Filtrar</button>
      {(tabla || quien) && <Link className={ui.btnGhost} href="/gestion/auditoria">Quitar filtros</Link>}
      <span className={`${ls.fin} ${ls.resumen}`}>{filas.length >= 300 ? 'Los 300 más recientes' : plural(filas.length, 'cambio', 'cambios')}</span>
    </form>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p>
      : !filas.length ? <p className={ui.empty}>No hay cambios registrados{tabla || quien ? ' con estos filtros' : ''}.</p>
      : <div className={ls.grupos}>{dias.map(([d, l]) => <section key={d} className={ls.grupo} style={conColor('#1b1b22')}>
        <div className={ls.grupoCab}><h3>{d === hoy ? 'Hoy' : d === ayer ? 'Ayer' : fechaCorta(d)}</h3><small>{plural(l.length, 'cambio', 'cambios')}</small></div>
        <ul className={ls.filas}>{l.map(e => {
          const { texto, color, Icono } = ACCION[e.accion] ?? ACCION.update;
          return <li key={e.id} className={`${ls.fila} ${s.cambio}`} style={conColor(color)}>
            <time dateTime={e.at}>{hora(e.at)}</time>
            <span className={ls.icono}><Icono size={17} aria-hidden /></span>
            <span className={ls.texto}><strong>{NOMBRE_TABLA[e.tabla] ?? e.tabla}</strong><small>{texto} · {e.email ?? 'el sistema'}</small></span>
            <div className={s.detalle}><Cambios e={e} /></div>
          </li>;
        })}</ul>
      </section>)}</div>}
    {filas.length > ver && <p className={ui.toolbar}><span className={ui.muted}>Ves {mostradas.length} de {filas.length} cambios.</span><Link className={ui.btnSec} href={masHref} scroll={false}>Ver 50 más</Link></p>}
    {ver >= 300 && filas.length >= 300 && <p className={ui.help}>Se muestran los 300 cambios más recientes. Filtra por sección para ver más atrás.</p>}
  </div>;
}
