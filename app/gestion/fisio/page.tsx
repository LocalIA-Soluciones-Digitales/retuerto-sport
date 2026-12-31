import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, TriangleAlert } from 'lucide-react';
import { AgendaFisio } from '@/components/gestion/fisio/agenda';
import type { Agenda } from '@/components/gestion/fisio/tipos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, lunesDe, sumarDias } from '@/lib/gestion/formato';
import { tieneRol } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Agenda de fisioterapia' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const sesion = await exigirSeccion('/gestion/fisio');
  const { aviso } = await searchParams;
  const lunes = lunesDe(diaMadrid());
  const fisio = tieneRol(sesion.roles, ['fisio'], true);
  const [agenda, jugadores] = await Promise.all([
    rpc<Agenda>('retuerto_fisio_agenda', { p_desde: lunes, p_hasta: sumarDias(lunes, 6) }),
    fisio ? rpc<Opcion[]>('retuerto_admin_opciones', { p_tabla: 'jugadores' }) : Promise.resolve({ data: [] as Opcion[], error: null }),
  ]);

  return <div className={ui.page}>
    <Cabecera titulo="Agenda de fisioterapia"
      sub={fisio ? 'Pulsa una cita para confirmarla, moverla o cancelarla. También puedes arrastrarla o pulsar un hueco libre para crear otra.' : 'Ocupación de la agenda de fisioterapia.'}>
      {fisio && <>
        <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/cuenta#avisos"><Bell size={14} aria-hidden />Avisos</Link>
        <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio/lesiones">Lesiones</Link>
        <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio/disponibilidad">Horario y tipos</Link>
      </>}
    </Cabecera>
    {aviso === 'sin-permiso' && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No tienes acceso a esa sección. Si lo necesitas, pide a administración que te añada el rol.</p>}
    {agenda.error || !agenda.data
      ? <p className={ui.alert} role="alert">{mensajeError(agenda.error) || 'No se ha podido cargar la agenda.'}</p>
      : <AgendaFisio inicial={agenda.data} desdeInicial={lunes} jugadores={jugadores.data ?? []}
        editable={fisio && agenda.data.clinico} miStaffId={sesion.staff?.id ?? null} />}
  </div>;
}
