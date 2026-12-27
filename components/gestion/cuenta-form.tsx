'use client';

import { useActionState } from 'react';
import { CircleCheck, KeyRound } from 'lucide-react';
import { cambiarContrasena } from '@/lib/gestion/acciones';
import ui from './ui.module.css';

/** Cambio de contraseña: pide la actual y la nueva dos veces. */
export function CambiarContrasena() {
  const [estado, enviar, enviando] = useActionState(cambiarContrasena, null);
  return <form action={enviar} className={ui.section} key={estado?.ok ? 'hecho' : 'form'}>
    <label className={ui.field}>
      <span className={ui.label}>Contraseña actual</span>
      <input className={ui.input} type="password" name="actual" required autoComplete="current-password" />
      <span className={ui.help}>Si nunca la has cambiado, es la que te dio el club.</span>
    </label>
    <label className={ui.field}>
      <span className={ui.label}>Nueva contraseña</span>
      <input className={ui.input} type="password" name="nueva" required minLength={8} autoComplete="new-password" />
      <span className={ui.help}>Mínimo 8 caracteres.</span>
    </label>
    <label className={ui.field}>
      <span className={ui.label}>Repite la nueva contraseña</span>
      <input className={ui.input} type="password" name="repetir" required minLength={8} autoComplete="new-password" />
    </label>
    {estado && !enviando && <p className={estado.ok ? ui.success : ui.alert} role={estado.ok ? 'status' : 'alert'}>
      {estado.ok && <CircleCheck size={18} aria-hidden />}{estado.mensaje}</p>}
    <button className={ui.btn} disabled={enviando} style={{ justifySelf: 'start' }}><KeyRound size={17} aria-hidden />{enviando ? 'Guardando…' : 'Cambiar contraseña'}</button>
  </form>;
}
