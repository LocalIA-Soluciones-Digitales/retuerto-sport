import type { Metadata } from 'next';
import Link from 'next/link';
import { NotaForm } from '@/components/gestion/fisio/nota-form';
import { ESTADOS_CITA, type EstadoCita } from '@/components/gestion/fisio/tipos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { fecha, fechaHora } from '@/lib/gestion/formato';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Ficha clínica' };

interface Ficha {
  jugador: { id: string; nombre: string; equipo: string | null; fecha_nacimiento: string | null; estado_medico: string };
  lesiones: { id: string; descripcion: string; zona: string | null; inicio: string; alta_prevista: string | null; alta: string | null; estado: string }[];
  notas: { id: string; texto: string; created_at: string }[];
  citas: { id: string; inicio: string; estado: EstadoCita; tipo: string | null; motivo: string | null }[];
}

const MEDICO: Record<string, [string, string]> = { apto: ['Apto', ui.ok!], recuperacion: ['En recuperación', ui.aviso!], lesionado: ['Lesionado', ui.error!] };
const LESION: Record<string, [string, string]> = { activa: ['Activa', ui.error!], recuperacion: ['En recuperación', ui.aviso!], alta: ['Alta', ui.ok!] };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  await exigirSeccion('/gestion/fisio/lesiones');
  const { id } = await params;
  const valido = /^[0-9a-f-]{36}$/i.test(id);
  const r = valido ? await rpc<Ficha | null>('retuerto_fisio_ficha', { p_jugador_id: id }) : null;
  const volver = <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio">Agenda</Link>;

  if (!r || r.error || !r.data?.jugador) {
    return <div className={ui.page}>
      <Cabecera titulo="Ficha clínica">{volver}</Cabecera>
      <p className={ui.notice} role="status">{r?.error
        ? 'La ficha clínica solo la puede ver fisioterapia. Si eres fisio y ves este mensaje, pide a administración que revise tu perfil.'
        : 'No hemos encontrado este jugador.'}</p>
    </div>;
  }
  const { jugador, lesiones, notas, citas } = r.data;
  const [medico, tono] = MEDICO[jugador.estado_medico] ?? [jugador.estado_medico, ui.neutro!];

  return <div className={ui.page}>
    <Cabecera titulo={jugador.nombre} sub={<>{jugador.equipo ?? 'Sin equipo'}{jugador.fecha_nacimiento && <> · nacido el {fecha(jugador.fecha_nacimiento)}</>} · <span className={`${ui.badge} ${tono}`}>{medico}</span></>}>
      {volver}
      <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio/lesiones">Lesiones</Link>
    </Cabecera>

    <div className={ui.grid2} style={{ alignItems: 'start' }}>
      <section className={ui.section}>
        <h2 className={ui.sectionTitle}>Notas</h2>
        <div className={ui.card}><NotaForm jugadorId={jugador.id} /></div>
        {notas.length
          ? <ul className={ui.list}>{notas.map(n => <li key={n.id} className={ui.listItem}>
            <div><p className={ui.listMeta}>{fechaHora(n.created_at)}</p><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{n.texto}</p></div>
          </li>)}</ul>
          : <p className={ui.empty}>Sin notas todavía.</p>}
      </section>

      <div style={{ display: 'grid', gap: 28, alignContent: 'start' }}>
        <section className={ui.section}>
          <h2 className={ui.sectionTitle}>Lesiones</h2>
          {lesiones.length
            ? <ul className={ui.list}>{lesiones.map(l => {
              const [et, t] = LESION[l.estado] ?? [l.estado, ui.neutro!];
              return <li key={l.id} className={ui.listItem}>
                <div>
                  <p className={ui.listTitle}>{l.descripcion}{l.zona && <span className={ui.muted}> · {l.zona}</span>}</p>
                  <p className={ui.listMeta}>Desde {fecha(l.inicio)}{l.alta ? ` · alta el ${fecha(l.alta)}` : l.alta_prevista ? ` · alta prevista ${fecha(l.alta_prevista)}` : ''}</p>
                </div>
                <span className={`${ui.badge} ${t}`}>{et}</span>
              </li>;
            })}</ul>
            : <p className={ui.empty}>Sin lesiones registradas.</p>}
        </section>

        <section className={ui.section}>
          <h2 className={ui.sectionTitle}>Citas</h2>
          {citas.length
            ? <ul className={ui.list}>{citas.map(c => <li key={c.id} className={ui.listItem}>
              <div>
                <p className={ui.listTitle}>{fechaHora(c.inicio)} · {c.tipo ?? 'Cita'}</p>
                {c.motivo && <p className={ui.listMeta}>{c.motivo}</p>}
              </div>
              <span className={`${ui.badge} ${c.estado === 'realizada' ? ui.ok : c.estado === 'pendiente' ? ui.aviso : c.estado === 'confirmada' ? ui.info : ui.neutro}`}>{ESTADOS_CITA[c.estado] ?? c.estado}</span>
            </li>)}</ul>
            : <p className={ui.empty}>Sin citas.</p>}
        </section>
      </div>
    </div>
  </div>;
}
