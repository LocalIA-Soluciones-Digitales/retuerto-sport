'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { guardarRecurso } from '@/lib/gestion/acciones';
import ui from '../ui.module.css';

/** Añade una nota clínica a la ficha del jugador. */
export function NotaForm({ jugadorId }: { jugadorId: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();

  return <form className={ui.form} onSubmit={e => {
    e.preventDefault();
    if (!texto.trim()) return setError('Escribe la nota.');
    empezar(async () => {
      const r = await guardarRecurso('fisio_notas', { jugador_id: jugadorId, texto: texto.trim() });
      if (!r.ok) return setError(r.error ?? 'No se ha podido guardar la nota.');
      setTexto('');
      setError('');
      router.refresh();
    });
  }}>
    <label className={`${ui.field} ${ui.fieldWide}`}>
      <span className={ui.label}>Nueva nota</span>
      <textarea className={ui.textarea} value={texto} onChange={e => setTexto(e.target.value)} rows={3} maxLength={4000}
        placeholder="Evolución, tratamiento aplicado, pautas para casa…" />
    </label>
    {error && <p className={`${ui.alert} ${ui.fieldWide}`} role="alert">{error}</p>}
    <div className={ui.fieldWide}><button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : 'Añadir nota'}</button></div>
  </form>;
}
