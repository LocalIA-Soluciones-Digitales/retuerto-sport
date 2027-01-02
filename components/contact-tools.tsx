'use client';

import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import styles from './contact-page.module.css';

/** Copia un teléfono o un correo: en el ordenador es más útil que el enlace «tel:». */
export function CopyButton({ value, label, text = 'Copiar' }: { value: string; label: string; text?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'error'>('idle');
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setState('ok'); } catch { setState('error'); }
    window.setTimeout(() => setState('idle'), 2200);
  };
  return <button type="button" className={styles.copy} onClick={copy} aria-label={`Copiar ${label}`}>
    {state === 'ok' ? <Check size={18} aria-hidden /> : state === 'error' ? <X size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
    <span aria-live="polite">{state === 'ok' ? 'Copiado' : state === 'error' ? 'No se ha podido' : text}</span>
  </button>;
}
