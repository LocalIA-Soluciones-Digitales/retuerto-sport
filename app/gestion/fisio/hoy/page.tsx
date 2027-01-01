import type { Metadata } from 'next';
import Link from 'next/link';
import { JornadaFisio } from '@/components/gestion/fisio/hoy';
import type { Hoy } from '@/components/gestion/fisio/tipos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { etiquetaLarga } from '@/lib/gestion/calendario';
import { diaMadrid } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Hoy' };

export default async function Pagina() {
  await exigirSeccion('/gestion/fisio/hoy');
  const { data, error } = await rpc<Hoy>('retuerto_fisio_hoy');
  return <div className={ui.page}>
    <Cabecera titulo="Hoy" sub={etiquetaLarga(diaMadrid())}>
      <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio">Ver la agenda</Link>
    </Cabecera>
    {error || !data ? <p className={ui.alert} role="alert">{mensajeError(error) || 'No se ha podido cargar la jornada.'}</p> : <JornadaFisio datos={data} />}
  </div>;
}
