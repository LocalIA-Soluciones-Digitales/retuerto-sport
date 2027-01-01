import type { Metadata } from 'next';
import Link from 'next/link';
import { BotonImprimir, FichaClinica } from '@/components/gestion/fisio/ficha';
import type { Ficha } from '@/components/gestion/fisio/tipos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { fecha } from '@/lib/gestion/formato';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Ficha clínica' };

const MEDICO: Record<string, [string, string]> = { apto: ['Apto', ui.ok!], recuperacion: ['En recuperación', ui.aviso!], lesionado: ['Lesionado', ui.error!] };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  await exigirSeccion('/gestion/fisio/lesiones');
  const { id } = await params;
  const valido = /^[0-9a-f-]{36}$/i.test(id);
  const r = valido ? await rpc<Ficha | null>('retuerto_fisio_ficha', { p_jugador_id: id }) : null;

  if (!r || r.error || !r.data?.jugador) {
    return <div className={ui.page}>
      <Cabecera titulo="Ficha clínica"><Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio/lesiones">Lesiones y fichas</Link></Cabecera>
      <p className={ui.notice} role="status">{r?.error
        ? 'La ficha clínica solo la puede ver fisioterapia. Si eres fisio y ves este mensaje, pide a administración que revise tu perfil.'
        : 'No hemos encontrado este jugador.'}</p>
    </div>;
  }
  const { jugador } = r.data;
  const [medico, tono] = MEDICO[jugador.estado_medico] ?? [jugador.estado_medico, ui.neutro!];

  return <div className={ui.page}>
    <Cabecera titulo={jugador.nombre} sub={<>{jugador.equipo ?? 'Sin equipo'}{jugador.fecha_nacimiento && <> · nacido el {fecha(jugador.fecha_nacimiento)}</>} · <span className={`${ui.badge} ${tono}`}>{medico}</span></>}>
      <BotonImprimir />
    </Cabecera>
    <FichaClinica datos={r.data} />
  </div>;
}
