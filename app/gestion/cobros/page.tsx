import type { Metadata } from 'next';
import { Mail, Phone } from 'lucide-react';
import { EmitirCuotas, Pendientes, type CargoPendiente, type ConceptoCuota } from '@/components/gestion/economia/cobros';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Cabecera, SeccionRecurso, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { euros, fechaCorta } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion, type Sesion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Cobros y cuotas' };

const PESTANAS = [['pendientes', 'Pendientes'], ['familias', 'Por familia'], ['cuotas', 'Cuotas'], ['cargos', 'Todos los cargos']] as const;

interface DeudaFamilia {
  familia_id: string; familia: string; telefono: string | null; email: string | null;
  pendiente_centimos: number; cargos: number; vencido_centimos: number; mas_antiguo: string | null;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/cobros');
  const tab = pestana((await searchParams).tab, PESTANAS);
  return <div className={ui.page}>
    <Cabecera titulo="Cobros y cuotas" sub="Lo que deben las familias, cobros en mano y emisión de cuotas. Cada cobro se apunta solo en contabilidad." />
    <Pestanas base="/gestion/cobros" actual={tab} items={PESTANAS} />
    {tab === 'pendientes' && <TabPendientes sesion={sesion} />}
    {tab === 'familias' && <PorFamilia />}
    {tab === 'cuotas' && <TabCuotas sesion={sesion} />}
    {tab === 'cargos' && <SeccionRecurso clave="cargos" sesion={sesion} titulo="Todos los cargos" />}
  </div>;
}

async function TabPendientes({ sesion }: { sesion: Sesion }) {
  const [{ data, error }, ops] = await Promise.all([
    rpc<CargoPendiente[]>('retuerto_admin_listar', { p_tabla: 'cargos', p_filtros: { estado: 'pendiente' } }),
    opciones(['familias', 'jugadores']),
  ]);
  if (error) return <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>;
  const mapa = (l?: { id: string; label: string }[]) => Object.fromEntries((l ?? []).map(o => [o.id, o.label]));
  const cargos = [...(data ?? [])].sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999'));
  return <Pendientes cargos={cargos} familias={mapa(ops.familias)} jugadores={mapa(ops.jugadores)} puedeEscribir={puedeEscribir(sesion, 'cargos')} />;
}

async function PorFamilia() {
  const { data, error } = await rpc<DeudaFamilia[]>('retuerto_cobros_por_familia');
  if (error) return <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>;
  const filas = data ?? [];
  if (!filas.length) return <p className={ui.empty}>Ninguna familia tiene cargos pendientes.</p>;
  const total = filas.reduce((s, f) => s + f.pendiente_centimos, 0);
  const vencido = filas.reduce((s, f) => s + f.vencido_centimos, 0);
  return <section className={ui.section}>
    <p className={ui.small}>{filas.length} familias deben {euros(total)}{vencido > 0 ? `, de ello ${euros(vencido)} vencido` : ''}.</p>
    <div className={ui.tableWrap}><table className={ui.table}>
      <thead><tr><th scope="col">Familia</th><th scope="col">Contacto</th><th scope="col" className={ui.num}>Cargos</th><th scope="col">Desde</th>
        <th scope="col" className={ui.num}>Vencido</th><th scope="col" className={ui.num}>Pendiente</th></tr></thead>
      <tbody>{filas.map(f => <tr key={f.familia_id}>
        <td className={ui.strong}>{f.familia}</td>
        <td className={ui.nowrap} data-label="Contacto">
          {f.telefono && <a href={`tel:${f.telefono.replace(/\s/g, '')}`} aria-label={`Llamar a ${f.familia}`}><Phone size={14} aria-hidden /> {f.telefono}</a>}
          {f.telefono && f.email && <br />}
          {f.email && <a href={`mailto:${f.email}`} aria-label={`Escribir a ${f.familia}`}><Mail size={14} aria-hidden /> {f.email}</a>}
          {!f.telefono && !f.email && <span className={ui.muted}>Sin contacto</span>}
        </td>
        <td className={ui.num} data-label="Cargos">{f.cargos}</td>
        <td className={ui.nowrap} data-label="Desde">{fechaCorta(f.mas_antiguo)}</td>
        <td className={ui.num} data-label="Vencido">{f.vencido_centimos > 0 ? <span className={`${ui.badge} ${ui.error}`}>{euros(f.vencido_centimos)}</span> : <span className={ui.muted}>—</span>}</td>
        <td className={`${ui.num} ${ui.strong}`} data-label="Pendiente">{euros(f.pendiente_centimos)}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}

async function TabCuotas({ sesion }: { sesion: Sesion }) {
  const { data } = await rpc<(ConceptoCuota & { activo: boolean })[]>('retuerto_admin_listar', { p_tabla: 'cuotas_conceptos', p_filtros: { activo: true } });
  return <>
    {puedeEscribir(sesion, 'cargos') && <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Emitir cuotas</h2>
      <p className={ui.small}>Crea un cargo a cada jugador (o familia socia) que aún no tenga la cuota. Se puede repetir sin duplicar: sirve para las altas nuevas.</p>
      <EmitirCuotas conceptos={(data ?? []).map(({ id, nombre, temporada, importe_centimos, aplica, vence }) => ({ id, nombre, temporada, importe_centimos, aplica, vence }))} />
    </section>}
    <SeccionRecurso clave="cuotas_conceptos" sesion={sesion} titulo="Cuotas de la temporada" />
  </>;
}
