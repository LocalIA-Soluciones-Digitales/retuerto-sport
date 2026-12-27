import type { Metadata } from 'next';
import { FisioEquipo, type DatosEquipoFisio } from '@/components/gestion/fisio/equipo';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Fisio de mi equipo' };

export default async function Pagina() {
  await exigirSeccion('/gestion/fisio/equipo');
  const { data, error } = await rpc<DatosEquipoFisio>('retuerto_entrenador_fisio');
  return <div className={ui.page}>
    <Cabecera titulo="Fisio de mi equipo"
      sub="Los jugadores piden su cita desde Mi club. Aquí ves quién tiene cita, pides una por un jugador y controlas las faltas." />
    {error || !data
      ? <p className={ui.alert} role="alert">{mensajeError(error) || 'No se han podido cargar las citas.'}</p>
      : <FisioEquipo datos={data} />}
  </div>;
}
