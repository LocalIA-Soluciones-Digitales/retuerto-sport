import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { portalInicio } from '@/components/gestion/portal/datos';
import { TarjetaEvento, type Evento, type Inscripcion } from '@/components/gestion/portal/eventos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Eventos' };

export default async function Eventos() {
  await exigirFamilia('/mi-club/eventos');
  const [{ data }, inicio] = await Promise.all([rpc<{ eventos: Evento[]; inscripciones: Inscripcion[] }>('retuerto_portal_eventos'), portalInicio()]);
  if (!data) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar los eventos. Inténtalo de nuevo.</p>;
  const jugadores = (inicio?.jugadores ?? []).map(j => ({ id: j.id, nombre: j.nombre }));
  return <>
    <div>
      <h1 className={styles.titulo}>Eventos y campus</h1>
      <p className={styles.intro}>Torneos, campus y actividades del club. Inscribe a cada jugador por separado.</p>
    </div>
    {data.eventos.length
      ? <div className={styles.tarjetas}>{data.eventos.map(e => <TarjetaEvento key={e.id} evento={e} jugadores={jugadores} inscripciones={data.inscripciones} />)}</div>
      : <p className={ui.empty}>No hay eventos próximos para tus jugadores.</p>}
  </>;
}
