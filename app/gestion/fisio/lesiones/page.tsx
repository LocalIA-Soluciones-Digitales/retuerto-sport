import type { Metadata } from 'next';
import { FichasFisio } from '@/components/gestion/fisio/fichas';
import type { Lesion } from '@/components/gestion/fisio/tipos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import type { Opcion } from '@/lib/gestion/datos';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lesiones y fichas' };

export default async function Pagina() {
  await exigirSeccion('/gestion/fisio/lesiones');
  const [lesiones, jugadores] = await Promise.all([
    rpc<Lesion[]>('retuerto_admin_listar', { p_tabla: 'lesiones', p_filtros: {} }),
    rpc<Opcion[]>('retuerto_admin_opciones', { p_tabla: 'jugadores' }),
  ]);
  const error = lesiones.error ?? jugadores.error;
  return <div className={ui.page}>
    <Cabecera titulo="Lesiones y fichas" sub="Solo lo ve fisioterapia. El entrenador ve la fase, lo que puede hacer y la vuelta prevista, nunca la lesión." />
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <FichasFisio lesiones={lesiones.data ?? []} jugadores={jugadores.data ?? []} />}
  </div>;
}
