import type { Metadata } from 'next';
import { FisioEquipo, type Baja, type DatosEquipoFisio } from '@/components/gestion/fisio/equipo';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Fisio de mi equipo' };

export default async function Pagina() {
  await exigirSeccion('/gestion/fisio/equipo');
  const [{ data, error }, bajas] = await Promise.all([rpc<DatosEquipoFisio>('retuerto_entrenador_fisio'), rpc<Baja[]>('retuerto_entrenador_bajas')]);
  return <div className={ui.page}>
    <Cabecera titulo="Fisio de mi equipo"
      sub="Los jugadores piden su cita desde Mi club. Aquí ves quién está lesionado y qué puede hacer, quién tiene cita, y pides una por un jugador." />
    {error || !data || bajas.error
      ? <p className={ui.alert} role="alert">{mensajeError(error ?? bajas.error) || 'No se han podido cargar las citas.'}</p>
      : <FisioEquipo datos={data} bajas={bajas.data ?? []} />}
  </div>;
}
