'use client';

import { useActionState, useState } from 'react';
import { CircleCheck, KeyRound, Mail } from 'lucide-react';
import { entrarConContrasena, enviarEnlace } from '@/lib/gestion/acciones';
import ui from './ui.module.css';

/** Entrada por enlace mágico (familias y staff) o con contraseña (cuentas que ya la tienen). */
export function AccesoForm({ next }: { next: string }) {
  const [modo, setModo] = useState<'enlace' | 'contrasena'>('enlace');
  const [estado, enviar, enviando] = useActionState(enviarEnlace, null);
  const [estadoPass, entrar, entrando] = useActionState(entrarConContrasena, null);

  if (modo === 'enlace' && estado?.ok) return <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />{estado.mensaje}</p>;

  return <div className={ui.section}>
    {modo === 'enlace' ? <form action={enviar} className={ui.section}>
      <input type="hidden" name="next" value={next} />
      <label className={ui.field}>
        <span className={ui.label}>Tu email</span>
        <input className={ui.input} type="email" name="email" required autoComplete="email" inputMode="email" placeholder="nombre@ejemplo.com" />
        <span className={ui.help}>El que diste al club. Te enviaremos un enlace para entrar, sin contraseñas.</span>
      </label>
      {estado && !estado.ok && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={ui.btn} disabled={enviando}><Mail size={17} aria-hidden />{enviando ? 'Enviando…' : 'Enviarme el enlace'}</button>
    </form> : <form action={entrar} className={ui.section}>
      <input type="hidden" name="next" value={next} />
      <label className={ui.field}>
        <span className={ui.label}>Email</span>
        <input className={ui.input} type="email" name="email" required autoComplete="username" inputMode="email" />
      </label>
      <label className={ui.field}>
        <span className={ui.label}>Contraseña</span>
        <input className={ui.input} type="password" name="password" required autoComplete="current-password" />
      </label>
      {estadoPass && !estadoPass.ok && <p className={ui.alert} role="alert">{estadoPass.mensaje}</p>}
      <button className={ui.btn} disabled={entrando}><KeyRound size={17} aria-hidden />{entrando ? 'Entrando…' : 'Entrar'}</button>
    </form>}
    <button type="button" className={ui.btnGhost} onClick={() => setModo(modo === 'enlace' ? 'contrasena' : 'enlace')}>
      {modo === 'enlace' ? 'Tengo contraseña: entrar con ella' : 'Prefiero recibir un enlace por email'}
    </button>
  </div>;
}
