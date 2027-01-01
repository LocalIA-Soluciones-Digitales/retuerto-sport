import type { Metadata } from 'next';
import { Preguntas, type Pregunta } from '@/components/gestion/admin/preguntas';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Preguntas del chat' };

export default async function Pagina() {
  await exigirSeccion('/gestion/preguntas');
  const { data, error } = await rpc<Pregunta[]>('retuerto_asistente_listar');
  return <div className={ui.page}>
    <Cabecera titulo="Preguntas del chat" sub="Lo que la gente ha preguntado al asistente de la web y no ha sabido contestar, sin datos de quién lo escribió. Se borran solas a los 90 días." />
    {data ? <Preguntas preguntas={data} /> : <p className={ui.alert} role="alert">{mensajeError(error)}</p>}
  </div>;
}
