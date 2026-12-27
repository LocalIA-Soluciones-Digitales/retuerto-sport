import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lesiones' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/fisio/lesiones');
  return <div className={ui.page}>
    <Cabecera titulo="Lesiones" sub="Solo fisioterapia ve este apartado. El estado médico del jugador (apto, en recuperación o lesionado) se calcula a partir de sus lesiones y lo ve el entrenador al pasar lista, sin el detalle.">
      <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio">Agenda</Link>
    </Cabecera>
    <SeccionRecurso clave="lesiones" sesion={sesion} vacio="No hay lesiones registradas." />
  </div>;
}
