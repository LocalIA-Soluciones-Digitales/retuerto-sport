import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { portalInicio } from '@/components/gestion/portal/datos';
import { MisCitas, ReservaFisio, type EstadoJugador } from '@/components/gestion/portal/fisio';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Fisioterapia' };

interface PortalFisio {
  tipos: { id: string; nombre: string; minutos: number; precio_centimos: number | null }[];
  dias_max: number;
  horas_cancelacion: number;
  max_activas?: number;
  faltas_max?: number;
  jugadores?: EstadoJugador[];
  citas: { id: string; inicio: string; fin: string; estado: string; jugador: string | null; tipo: string | null; fisio: string | null; motivo: string | null }[];
}

export default async function Fisio() {
  await exigirFamilia('/mi-club/fisio');
  const [{ data }, inicio] = await Promise.all([rpc<PortalFisio>('retuerto_portal_fisio'), portalInicio()]);
  if (!data || !inicio) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar la agenda. Inténtalo de nuevo.</p>;
  return <>
    <div>
      <h1 className={styles.titulo}>Cita con fisio</h1>
      <p className={styles.intro}>Elige jugador, tipo de cita, día y hora. Cada jugador puede tener una cita pendiente; si el club la cambia o la cancela, te avisaremos aquí.</p>
    </div>
    <ReservaFisio jugadores={inicio.jugadores.map(j => ({ id: j.id, nombre: j.nombre }))} tipos={data.tipos} diasMax={data.dias_max}
      estados={data.jugadores ?? []} maxActivas={data.max_activas ?? 0} faltasMax={data.faltas_max ?? 0} />
    <MisCitas citas={data.citas} horasCancelacion={data.horas_cancelacion} />
  </>;
}
