'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, MessageCircleQuestion } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { fechaCorta } from '@/lib/gestion/formato';
import { conColor } from '../color';
import k from '../kit.module.css';
import ls from '../listas.module.css';
import { plural } from '../resumenes';
import ui from '../ui.module.css';
import s from './admin.module.css';

export interface Pregunta { id: string; pregunta: string; veces: number; ultima_at: string }

export function Preguntas({ preguntas }: { preguntas: Pregunta[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const quitar = (id: string) => iniciar(async () => {
    setError(null);
    const r = await accion('retuerto_asistente_quitar', { p_id: id });
    if (!r.ok) setError(r.error ?? 'No se ha podido quitar.'); else router.refresh();
  });
  if (!preguntas.length) return <div className={k.vacio}><MessageCircleQuestion size={34} aria-hidden /><strong>El asistente lo ha contestado todo</strong><p>Cuando no entienda una pregunta, aparecerá aquí.</p></div>;
  const max = Math.max(...preguntas.map(p => p.veces)), total = preguntas.reduce((a, p) => a + p.veces, 0);
  return <section className={ui.section}>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    <div className={ls.grupo} style={conColor('#1763c6')}>
      <div className={ls.grupoCab}><h3>Sin contestar</h3><small>{plural(preguntas.length, 'pregunta distinta', 'preguntas distintas')}, hechas {plural(total, 'vez', 'veces')}</small></div>
      <ul className={ls.filas}>{preguntas.map(p => <li key={p.id} className={`${ls.fila} ${s.pregunta}`}>
        <strong>«{p.pregunta}»</strong>
        <span className={s.veces}><span className={ls.pista}><i style={{ width: `${p.veces / max * 100}%`, background: '#1763c6' }} /></span><small><b>{plural(p.veces, 'vez', 'veces')}</b> · última, {fechaCorta(p.ultima_at)}</small></span>
        <button type="button" className={ui.btnSec} disabled={pendiente} onClick={() => quitar(p.id)} aria-label={`Quitar: ${p.pregunta}`}><Check size={15} aria-hidden />Ya está</button>
      </li>)}</ul>
    </div>
  </section>;
}
