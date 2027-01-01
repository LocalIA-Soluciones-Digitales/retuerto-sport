'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CheckCheck, Phone, Stethoscope, TriangleAlert, UserX } from 'lucide-react';
import { guardarRecurso } from '@/lib/gestion/acciones';
import { fecha, fechaCorta, hora } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { NotaForm } from './nota-form';
import { FASES, TONO_FASE, type CitaHoy, type Hoy } from './tipos';
import styles from './clinica.module.css';

/** La jornada del fisio: a quién ve hoy, qué le pasa y qué se apuntó la última vez. */
export function JornadaFisio({ datos }: { datos: Hoy }) {
  const { citas, sin_cerrar: sinCerrar, por_valorar: porValorar } = datos;
  return <>
    {porValorar.length > 0 && <section className={ui.section} aria-labelledby="valorar">
      <h2 id="valorar" className={ui.sectionTitle}>Por valorar <small>{porValorar.length}</small></h2>
      <ul className={ui.list}>{porValorar.map(l => <li key={l.id} className={ui.listItem}>
        <div><p className={ui.listTitle}>{l.jugador}{l.equipo && <span className={ui.muted}> · {l.equipo}</span>}</p>
          <p className={ui.listMeta}>{l.descripcion} · {l.avisa ? `avisa ${l.avisa}, ` : ''}{fechaCorta(l.created_at)}</p></div>
        <Link className={`${ui.btn} ${ui.small}`} href={`/gestion/fisio/jugador/${l.jugador_id}`}>Valorar</Link>
      </li>)}</ul>
    </section>}

    <section className={ui.section} aria-labelledby="citas-hoy">
      <h2 id="citas-hoy" className={ui.sectionTitle}>Citas de hoy <small>{citas.length}</small></h2>
      {citas.length ? <ul className={styles.jornada}>{citas.map(c => <Paciente key={c.id} cita={c} />)}</ul>
        : <p className={ui.empty}>Hoy no tienes citas.</p>}
    </section>

    {sinCerrar.length > 0 && <section className={ui.section} aria-labelledby="sin-cerrar">
      <h2 id="sin-cerrar" className={ui.sectionTitle}>Sin cerrar de días anteriores <small>{sinCerrar.length}</small></h2>
      <p className={ui.help}>Marca si vinieron: las faltas solo cuentan si quedan apuntadas.</p>
      <ul className={ui.list}>{sinCerrar.map(c => <SinCerrar key={c.id} cita={c} />)}</ul>
    </section>}
  </>;
}

function useMarcar(id: string) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const marcar = (estado: string) => empezar(async () => {
    const r = await guardarRecurso('fisio_citas', { id, estado });
    setError(r.ok ? '' : r.error ?? 'No se ha podido guardar.');
    if (r.ok) router.refresh();
  });
  return { marcar, error, pendiente };
}

/** Cita de otro día: solo falta decir si vino. */
function SinCerrar({ cita: c }: { cita: CitaHoy }) {
  const { marcar, error, pendiente } = useMarcar(c.id);
  return <li className={styles.sinCerrar}>
    <div><p className={ui.listTitle}>{c.jugador_id ? <Link href={`/gestion/fisio/jugador/${c.jugador_id}`}>{c.titulo}</Link> : c.titulo}</p>
      <p className={ui.listMeta}>{[`${fechaCorta(c.inicio)}, ${hora(c.inicio)}`, c.equipo].filter(Boolean).join(' · ')}</p>
      {error && <p className={ui.alert} role="alert">{error}</p>}</div>
    <span className={ui.actions}>
      <button className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => marcar('realizada')}>Vino</button>
      <button className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => marcar('no_presentado')}>No vino</button>
    </span>
  </li>;
}

function Paciente({ cita: c }: { cita: CitaHoy }) {
  const [nota, setNota] = useState(false);
  const { marcar, error, pendiente } = useMarcar(c.id);
  const abierta = c.estado === 'pendiente' || c.estado === 'confirmada';

  return <li className={styles.paciente} data-cerrada={!abierta || undefined}>
    <div className={styles.pacienteHora}><strong>{hora(c.inicio)}</strong><small>{hora(c.fin)}</small></div>
    <div className={styles.pacienteCuerpo}>
      <p className={styles.pacienteNombre}>{c.jugador_id ? <Link href={`/gestion/fisio/jugador/${c.jugador_id}`}>{c.titulo}</Link> : c.titulo}
        <small>{[c.equipo, c.tipo].filter(Boolean).join(' · ')}</small></p>
      {c.importante && <p className={styles.importante}><TriangleAlert size={15} aria-hidden />{c.importante}</p>}
      {c.lesiones.map(l => <p key={l.id} className={styles.linea}><Stethoscope size={15} aria-hidden /><span>{l.descripcion}{l.zona && ` · ${l.zona}`}</span><span className={`${ui.badge} ${ui[TONO_FASE[l.estado]]}`}>{FASES[l.estado]}</span></p>)}
      {c.motivo && <p className={styles.dato}><b>Motivo</b>{c.motivo}</p>}
      {c.ultima_nota ? <p className={styles.dato}><b>{fecha(c.ultima_nota.created_at)}</b><span className={styles.recorte}>{c.ultima_nota.texto}{c.ultima_nota.dolor !== null && ` (dolor ${c.ultima_nota.dolor})`}</span></p>
        : c.jugador_id && <p className={ui.help}>Sin notas anteriores.</p>}
      {error && <p className={ui.alert} role="alert">{error}</p>}
      {nota && c.jugador_id ? <NotaForm jugadorId={c.jugador_id} lesiones={c.lesiones} citaId={c.id} cerrar={() => setNota(false)} />
        : <div className={ui.actions}>
          {abierta ? <>
            <button className={`${ui.btn} ${ui.small}`} disabled={pendiente} onClick={() => c.jugador_id ? setNota(true) : marcar('realizada')}><CheckCheck size={15} aria-hidden />Hecha</button>
            <button className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => marcar('no_presentado')}><UserX size={15} aria-hidden />No vino</button>
          </> : <>
            <span className={`${ui.badge} ${c.estado === 'realizada' ? ui.ok : ui.error}`}>{c.estado === 'realizada' ? 'Hecha' : 'No vino'}</span>
            {c.estado === 'no_presentado' && <button className={`${ui.btnGhost} ${ui.small}`} disabled={pendiente} onClick={() => marcar('confirmada')}>Deshacer</button>}
          </>}
          {abierta && c.telefono && <a className={`${ui.btnGhost} ${ui.small}`} href={`tel:${c.telefono.replace(/\s/g, '')}`}><Phone size={14} aria-hidden />{c.telefono}</a>}
        </div>}
    </div>
  </li>;
}
