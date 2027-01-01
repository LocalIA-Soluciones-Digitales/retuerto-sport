'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Pencil, Phone, Plus, Printer, TriangleAlert } from 'lucide-react';
import { borrarRecurso, guardarRecurso } from '@/lib/gestion/acciones';
import { diaMadrid, fecha, fechaHora } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { NotaForm } from './nota-form';
import { ESTADOS_CITA, FASES, TONO_FASE, type Fase, type Ficha, type Lesion, type Nota } from './tipos';
import styles from './clinica.module.css';

export const BotonImprimir = () => <button type="button" className={`${ui.btnSec} ${ui.small} ${styles.soloPantalla}`} onClick={() => window.print()} title="Para el médico o para guardar en PDF"><Printer size={15} aria-hidden />Informe</button>;

/** Ficha clínica: lo importante, las lesiones abiertas con su evolución y, aparte, lo pasado. */
export function FichaClinica({ datos }: { datos: Ficha }) {
  const { jugador, ficha, contactos, lesiones, notas, citas } = datos;
  const [nueva, setNueva] = useState(false);
  const abiertas = lesiones.filter(l => l.estado !== 'alta');
  const pasadas = lesiones.filter(l => l.estado === 'alta');
  const generales = notas.filter(n => !n.lesion_id);

  return <>
    <div className={styles.datos}>
      <Importante jugadorId={jugador.id} ficha={ficha} />
      {contactos.length > 0 && <ul className={styles.contactos} aria-label="Contactos de la familia">{contactos.map((c, i) => <li key={i}>
        <a href={`tel:${c.telefono.replace(/\s/g, '')}`}><Phone size={14} aria-hidden />{c.nombre} · {c.telefono}</a></li>)}</ul>}
    </div>

    <div className={styles.columnas}>
      <div className={styles.principal}>
        {abiertas.map(l => <LesionAbierta key={l.id} lesion={l} notas={notas.filter(n => n.lesion_id === l.id)} />)}
        {nueva ? <FormLesion jugadorId={jugador.id} cerrar={() => setNueva(false)} />
          : <div className={styles.soloPantalla}>{!abiertas.length && <p className={ui.muted}>Sin lesiones abiertas.</p>}
            <button className={`${ui.btnSec} ${ui.small}`} onClick={() => setNueva(true)}><Plus size={15} aria-hidden />Nueva lesión</button></div>}
        {generales.length > 0 && <section className={ui.section}>
          <h2 className={ui.sectionTitle}>Notas generales</h2><Notas notas={generales} /></section>}
        {pasadas.length > 0 && <section className={ui.section}>
          <h2 className={ui.sectionTitle}>Lesiones anteriores <small>{pasadas.length}</small></h2>
          {pasadas.map(l => <Pasada key={l.id} lesion={l} notas={notas.filter(n => n.lesion_id === l.id)} />)}
        </section>}
      </div>

      <div className={`${styles.lateral} ${styles.soloPantalla}`}>
        <section className={ui.card}><NotaForm jugadorId={jugador.id} lesiones={abiertas} /></section>
        <section className={ui.section}>
          <h2 className={ui.sectionTitle}>Citas</h2>
          {citas.length ? <><Citas citas={citas.slice(0, 5)} />
            {citas.length > 5 && <details className={styles.mas}><summary>Ver {citas.length - 5} más</summary><Citas citas={citas.slice(5)} /></details>}</>
            : <p className={ui.muted}>Sin citas.</p>}
        </section>
      </div>
    </div>
  </>;
}

const Citas = ({ citas }: { citas: Ficha['citas'] }) => <ul className={ui.list}>{citas.map(c => <li key={c.id} className={ui.listItem}>
  <div><p className={ui.listTitle}>{fechaHora(c.inicio)}</p><p className={ui.listMeta}>{[c.tipo ?? 'Cita', c.motivo].filter(Boolean).join(' · ')}</p></div>
  <span className={`${ui.badge} ${c.estado === 'realizada' ? ui.ok : c.estado === 'no_presentado' ? ui.error : c.estado === 'confirmada' ? ui.info : ui.neutro}`}>{ESTADOS_CITA[c.estado] ?? c.estado}</span>
</li>)}</ul>;

const Notas = ({ notas }: { notas: Nota[] }) => <ol className={styles.notas}>{notas.map(n => <li key={n.id}>
  <p className={ui.listMeta}>{fecha(n.created_at)}{n.dolor !== null && <b> · dolor {n.dolor}</b>}</p><p>{n.texto}</p></li>)}</ol>;

function Importante({ jugadorId, ficha }: { jugadorId: string; ficha: Ficha['ficha'] }) {
  const router = useRouter();
  const [editar, setEditar] = useState(false);
  const [texto, setTexto] = useState(ficha?.importante ?? '');
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  if (!editar) return <div className={styles.importante} data-vacio={!ficha?.importante || undefined}>
    {ficha?.importante && <><TriangleAlert size={17} aria-hidden /><span>{ficha.importante}</span></>}
    <button className={`${ui.btnGhost} ${ui.small} ${styles.soloPantalla}`} onClick={() => { setTexto(ficha?.importante ?? ''); setEditar(true); }}>
      {ficha?.importante ? <><Pencil size={14} aria-hidden />Cambiar</> : <><Plus size={14} aria-hidden />Añadir alergias, operaciones o medicación</>}</button>
  </div>;
  return <form className={styles.nota} onSubmit={e => { e.preventDefault(); empezar(async () => {
    const r = await guardarRecurso('fisio_fichas', { ...(ficha ? { id: ficha.id } : { jugador_id: jugadorId }), importante: texto.trim() || null });
    if (!r.ok) return setError(r.error ?? 'No se ha podido guardar.');
    setEditar(false); setError(''); router.refresh();
  }); }}>
    <label className={ui.field}><span className={ui.label}>A tener en cuenta siempre</span>
      <textarea className={ui.textarea} style={{ minHeight: 60 }} value={texto} onChange={e => setTexto(e.target.value)} maxLength={500} autoFocus placeholder="Alergias, operaciones, medicación…" /></label>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    <div className={ui.actions}><button className={`${ui.btn} ${ui.small}`} disabled={pendiente}>Guardar</button>
      <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setEditar(false)}>Cancelar</button></div>
  </form>;
}

function LesionAbierta({ lesion: l, notas }: { lesion: Lesion; notas: Nota[] }) {
  const router = useRouter();
  const [editar, setEditar] = useState(false);
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const dolores = notas.filter(n => n.dolor !== null).map(n => n.dolor).reverse();
  const fase = (estado: Fase) => empezar(async () => {
    const r = await guardarRecurso('lesiones', { id: l.id, estado });
    setError(r.ok ? '' : r.error ?? 'No se ha podido cambiar.');
    if (r.ok) router.refresh();
  });
  if (editar) return <FormLesion jugadorId={l.jugador_id} lesion={l} cerrar={() => setEditar(false)} />;
  return <section className={styles.lesion} aria-label={l.descripcion}>
    <div className={styles.lesionCab}>
      <div><h2>{l.descripcion}</h2><p className={ui.listMeta}>{[l.zona, `desde ${fecha(l.inicio)}`, l.alta_prevista && `vuelta prevista ${fecha(l.alta_prevista)}`].filter(Boolean).join(' · ')}</p></div>
      <button className={`${ui.btnSec} ${ui.small} ${styles.soloPantalla}`} onClick={() => setEditar(true)}><Pencil size={14} aria-hidden />Editar</button>
    </div>
    {l.estado === 'valorar' && <p className={ui.notice}>Lo ha avisado su entrenador. Elige una fase, o «Alta» si no es nada.</p>}
    <div className={styles.fases} role="group" aria-label="Fase">{(['activa', 'recuperacion', 'grupo', 'alta'] as const).map(f => <button key={f} type="button" aria-pressed={l.estado === f} data-tono={TONO_FASE[f]}
      disabled={pendiente} onClick={() => l.estado !== f && fase(f)}>{FASES[f]}</button>)}</div>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    {l.indicaciones && <p className={styles.dato}><b>Entrenador</b>{l.indicaciones}</p>}
    {l.pautas && <p className={styles.dato}><b>Para casa</b><span>{l.pautas}</span></p>}
    {dolores.length > 1 && <p className={styles.dato}><b>Dolor</b><span className={styles.evolucion}>{dolores.slice(-8).join(' → ')}</span></p>}
    {notas.length > 0 ? <><Notas notas={notas.slice(0, 4)} />
      {notas.length > 4 && <details className={styles.mas}><summary>Ver {notas.length - 4} notas más</summary><Notas notas={notas.slice(4)} /></details>}</>
      : <p className={ui.help}>Sin notas todavía.</p>}
  </section>;
}

function Pasada({ lesion: l, notas }: { lesion: Lesion; notas: Nota[] }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  return <details className={styles.pasada}>
    <summary><span><strong>{l.descripcion}</strong><small>{[l.zona, `${fecha(l.inicio)} – ${fecha(l.alta)}`].filter(Boolean).join(' · ')}</small></span></summary>
    {notas.length > 0 ? <Notas notas={notas} /> : <p className={ui.help}>Sin notas.</p>}
    <button className={`${ui.btnGhost} ${ui.small}`} disabled={pendiente} onClick={() => empezar(async () => { if ((await guardarRecurso('lesiones', { id: l.id, estado: 'activa' })).ok) router.refresh(); })}>Reabrir (ha recaído)</button>
  </details>;
}

function FormLesion({ jugadorId, lesion, cerrar }: { jugadorId: string; lesion?: Lesion; cerrar: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    descripcion: lesion?.descripcion ?? '', zona: lesion?.zona ?? '', inicio: lesion?.inicio ?? diaMadrid(), alta_prevista: lesion?.alta_prevista ?? '',
    estado: lesion?.estado ?? 'activa' as Fase, indicaciones: lesion?.indicaciones ?? '', pautas: lesion?.pautas ?? '',
  });
  const [borrar, setBorrar] = useState(false);
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }) });
  const terminar = (r: { ok: boolean; error?: string }) => { if (!r.ok) return setError(r.error ?? 'No se ha podido guardar.'); cerrar(); router.refresh(); };

  return <form className={styles.lesion} onSubmit={e => { e.preventDefault(); empezar(async () => {
    const vacio = (s: string) => s.trim() || null;
    terminar(await guardarRecurso('lesiones', { ...(lesion ? { id: lesion.id } : { jugador_id: jugadorId }), estado: f.estado, descripcion: f.descripcion.trim(), zona: vacio(f.zona),
      inicio: f.inicio, alta_prevista: vacio(f.alta_prevista), indicaciones: vacio(f.indicaciones), pautas: vacio(f.pautas) }));
  }); }}>
    <h2>{lesion ? 'Editar lesión' : 'Nueva lesión'}</h2>
    <div className={ui.form}>
      <label className={ui.field}><span className={ui.label}>Lesión <em>*</em></span><input className={ui.input} {...campo('descripcion')} required maxLength={300} autoFocus placeholder="P. ej. Esguince de tobillo" /></label>
      <label className={ui.field}><span className={ui.label}>Zona</span><input className={ui.input} {...campo('zona')} maxLength={80} placeholder="P. ej. Tobillo derecho" /></label>
      <label className={ui.field}><span className={ui.label}>Desde</span><input className={ui.input} type="date" {...campo('inicio')} required /></label>
      <label className={ui.field}><span className={ui.label}>Vuelta prevista</span><input className={ui.input} type="date" {...campo('alta_prevista')} /></label>
      {!lesion && <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Fase</span><select className={ui.select} {...campo('estado')}>{(['activa', 'recuperacion', 'grupo'] as const).map(x => <option key={x} value={x}>{FASES[x]}</option>)}</select></label>}
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Para el entrenador</span><input className={ui.input} {...campo('indicaciones')} maxLength={300} placeholder="P. ej. Solo carrera continua, sin contacto" />
        <span className={ui.help}>Lo lee su entrenador. No pongas aquí el diagnóstico.</span></label>
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Para casa</span><textarea className={ui.textarea} {...campo('pautas')} maxLength={3000} placeholder="Ejercicios, hielo, reposo… Puedes pegar el enlace de un vídeo." />
        <span className={ui.help}>Lo lee la familia en Mi club.</span></label>
    </div>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    <div className={ui.actions}>
      <button className={`${ui.btn} ${ui.small}`} disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar'}</button>
      <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={cerrar}>Cancelar</button>
      {lesion && (borrar
        ? <><button type="button" className={`${ui.btnDanger} ${ui.small}`} disabled={pendiente} onClick={() => empezar(async () => terminar(await borrarRecurso('lesiones', lesion.id)))}>Sí, borrar la lesión</button><button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setBorrar(false)}>No</button></>
        : <button type="button" className={`${ui.btnGhost} ${ui.small}`} style={{ marginLeft: 'auto' }} onClick={() => setBorrar(true)}>Borrar</button>)}
    </div>
  </form>;
}
