'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accion, guardarRecurso } from '@/lib/gestion/acciones';
import ui from '../ui.module.css';
import styles from './clinica.module.css';

interface Props {
  jugadorId: string;
  lesiones: { id: string; descripcion: string }[];
  /** Con cita: al guardar queda como realizada y la nota se une a ella. */
  citaId?: string;
  cerrar?: () => void;
}

/** Nota de sesión: texto, dolor (opcional) y a qué lesión se refiere. */
export function NotaForm({ jugadorId, lesiones, citaId, cerrar }: Props) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [dolor, setDolor] = useState<number | null>(null);
  const [lesion, setLesion] = useState(lesiones[0]?.id ?? '');
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  // Si se da el alta a la lesión elegida, la nota pasa a ser general.
  const lesionId = lesiones.some(l => l.id === lesion) ? lesion : null;

  const guardar = () => {
    if (!citaId && !texto.trim() && dolor === null) return setError('Escribe la nota o marca el dolor.');
    empezar(async () => {
      const r = citaId
        ? await accion('retuerto_fisio_cerrar_cita', { p_cita_id: citaId, p_texto: texto.trim() || null, p_dolor: dolor, p_lesion_id: lesionId })
        : await guardarRecurso('fisio_notas', { jugador_id: jugadorId, texto: texto.trim() || 'Solo dolor.', dolor, lesion_id: lesionId });
      if (!r.ok) return setError(r.error ?? 'No se ha podido guardar.');
      setTexto(''); setDolor(null); setError('');
      cerrar?.();
      router.refresh();
    });
  };

  return <form className={styles.nota} onSubmit={e => { e.preventDefault(); guardar(); }}>
    <label className={ui.field}>
      <span className={ui.label}>{citaId ? 'Nota de la sesión' : 'Nueva nota'}{citaId && <span className={ui.help}> · opcional</span>}</span>
      <textarea className={ui.textarea} value={texto} onChange={e => setTexto(e.target.value)} rows={3} maxLength={4000}
        autoFocus={!!citaId} placeholder="Qué has hecho y cómo responde" />
    </label>
    <fieldset className={styles.dolor}>
      <legend className={ui.label}>Dolor <span className={ui.help}>· opcional, de 0 a 10</span></legend>
      <div>{Array.from({ length: 11 }, (_, n) => <button key={n} type="button" aria-pressed={dolor === n} aria-label={`Dolor ${n}`} onClick={() => setDolor(dolor === n ? null : n)}>{n}</button>)}</div>
    </fieldset>
    {lesiones.length > 0 && <label className={ui.field}>
      <span className={ui.label}>Sobre</span>
      <select className={ui.select} value={lesionId ?? ''} onChange={e => setLesion(e.target.value)}>
        {lesiones.map(l => <option key={l.id} value={l.id}>{l.descripcion}</option>)}
        <option value="">Otra cosa (nota general)</option>
      </select>
    </label>}
    {error && <p className={ui.alert} role="alert">{error}</p>}
    <div className={ui.actions}>
      <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : citaId ? 'Guardar y marcar hecha' : 'Añadir nota'}</button>
      {cerrar && <button type="button" className={ui.btnGhost} onClick={cerrar}>Cancelar</button>}
    </div>
  </form>;
}
