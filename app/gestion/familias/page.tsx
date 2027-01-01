import type { Metadata } from 'next';
import { BadgeCheck, House, KeyRound, UserPlus } from 'lucide-react';
import { Domiciliaciones, ListaFamilias, SolicitudesSocio, type Familia, type Hijo, type Mandato, type SolicitudSocio, type Tutor } from '@/components/gestion/club/familias';
import { BotonAnadir } from '@/components/gestion/editor';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { plural } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { ordenarEquipos, type EquipoPanel } from '@/lib/gestion/categorias';
import { opciones } from '@/lib/gestion/datos';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Familias y socios' };

const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Familias({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/familias');
  const sepa = puedeEscribir(sesion, 'mandatos_sepa');
  const [fam, tut, jug, equ, sol, man, ops] = await Promise.all([
    listar<Familia>('familias'), listar<Tutor>('familia_tutores'), listar<Hijo>('jugadores'), listar<EquipoPanel>('equipos'), listar<SolicitudSocio>('socio_solicitudes'),
    sepa ? listar<Mandato>('mandatos_sepa') : null, opciones(['familias', 'equipos']),
  ]);
  const familias = fam.data ?? [], tutores = tut.data ?? [], solicitudes = sol.data ?? [], jugadores = jug.data ?? [];
  const activas = familias.filter(f => f.activa), socias = activas.filter(f => f.socio).length, conTutor = new Set(tutores.map(t => t.familia_id));
  const conAcceso = activas.filter(f => conTutor.has(f.id)).length, pendientes = solicitudes.filter(x => x.estado === 'pendiente').length;
  const pestanas = [['familias', 'Familias'], ['solicitudes', pendientes ? `Solicitudes de socio (${pendientes})` : 'Solicitudes de socio'], ...(sepa ? [['sepa', 'Domiciliaciones'] as const] : [])] as [string, string][];
  const tab = pestana((await searchParams).tab, pestanas), escribir = puedeEscribir(sesion, 'familias');
  const error = fam.error ?? tut.error ?? sol.error ?? jug.error;

  return <div className={ui.page}>
    <Cabecera titulo="Familias y socios" sub="Cada familia con sus jugadores, su contacto y quién puede entrar en «Mi club».">
      {escribir && <BotonAnadir clave="familias" texto="Añadir familia" opciones={{}} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'Familias', valor: activas.length, nota: plural(jugadores.filter(j => j.activo && j.familia_id).length, 'jugador', 'jugadores'), color: '#1763c6', Icono: House },
        { texto: 'Socias del club', valor: socias, nota: activas.length ? `${Math.round(socias / activas.length * 100)} % de las familias` : '', color: '#157a43', Icono: BadgeCheck },
        { texto: 'Con acceso a «Mi club»', valor: conAcceso, nota: activas.length - conAcceso ? `Faltan ${activas.length - conAcceso}` : 'Todas pueden entrar', color: '#7c3aed', Icono: KeyRound },
        { texto: 'Quieren ser socias', valor: pendientes, nota: pendientes ? 'Esperan respuesta' : 'Nadie pendiente', color: '#b87708', Icono: UserPlus, alerta: pendientes > 0 },
      ]} />
      <Pestanas base="/gestion/familias" actual={tab} items={pestanas} />
      {tab === 'familias' && <ListaFamilias familias={familias} tutores={tutores} jugadores={jugadores} equipos={ordenarEquipos((equ.data ?? []).filter(e => e.activo))} opciones={ops}
        puede={{ familia: escribir, tutor: puedeEscribir(sesion, 'familia_tutores'), jugador: puedeEscribir(sesion, 'jugadores') }} />}
      {tab === 'solicitudes' && <SolicitudesSocio solicitudes={solicitudes} familias={familias} puedeEscribir={puedeEscribir(sesion, 'socio_solicitudes')} />}
      {tab === 'sepa' && <Domiciliaciones mandatos={man?.data ?? []} opciones={ops} />}
    </>}
  </div>;
}
