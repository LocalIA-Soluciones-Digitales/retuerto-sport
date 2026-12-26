'use client';

import { useActionState } from 'react';
import { CircleCheck, Mail } from 'lucide-react';
import { enviarEnlace } from '@/lib/gestion/acciones';
import ui from './ui.module.css';

export function AccesoForm({ next }: { next: string }) {
  const [estado, enviar, enviando] = useActionState(enviarEnlace, null);
  if (estado?.ok) return <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />{estado.mensaje}</p>;
  return <form action={enviar} className={ui.section}>
    <input type="hidden" name="next" value={next} />
    <label className={ui.field}>
      <span className={ui.label}>Tu email</span>
      <input className={ui.input} type="email" name="email" required autoComplete="email" inputMode="email" placeholder="nombre@ejemplo.com" />
      <span className={ui.help}>El que diste al club. Te enviaremos un enlace para entrar, sin contraseñas.</span>
    </label>
    {estado && !estado.ok && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
    <button className={ui.btn} disabled={enviando}><Mail size={17} aria-hidden />{enviando ? 'Enviando…' : 'Enviarme el enlace'}</button>
  </form>;
}
