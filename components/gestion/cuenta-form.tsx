'use client';

import { useActionState } from 'react';
import { CircleCheck, KeyRound } from 'lucide-react';
import { cambiarContrasena, recuperarContrasena } from '@/lib/gestion/acciones';
import { MIN_CONTRASENA } from '@/lib/gestion/acceso';
import styles from './acceso.module.css';
import { CampoContrasena } from './campo-contrasena';
import ui from './ui.module.css';

/** Cambio de contraseña. Con `sinActual` (acaba de entrar con un enlace de su correo) no pide la que tenía. */
export function CambiarContrasena({ email, sinActual = false }: { email: string; sinActual?: boolean }) {
  const [estado, enviar, enviando] = useActionState(cambiarContrasena, null);
  const [correo, recuperar, recuperando] = useActionState(recuperarContrasena, null);
  if (estado?.ok) return <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />{estado.mensaje}</p>;
  return <div className={ui.section}>
    <form action={enviar} className={ui.section}>
      {/* Para que el gestor de contraseñas la guarde con la cuenta correcta. */}
      <input type="text" name="usuario" autoComplete="username" value={email} readOnly hidden />
      {!sinActual && <CampoContrasena etiqueta="Contraseña actual" name="actual" autoComplete="current-password" />}
      <CampoContrasena etiqueta="Nueva contraseña" ayuda={`Mínimo ${MIN_CONTRASENA} caracteres.`} name="nueva" minLength={MIN_CONTRASENA} autoComplete="new-password" />
      <CampoContrasena etiqueta="Repite la nueva contraseña" name="repetir" minLength={MIN_CONTRASENA} autoComplete="new-password" />
      {estado && !enviando && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={ui.btn} disabled={enviando} style={{ justifySelf: 'start' }}><KeyRound size={17} aria-hidden />{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
    {!sinActual && (correo?.ok ? <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />Te hemos enviado un enlace a {correo.mensaje}. Ábrelo para poner una nueva.</p> : <form action={recuperar} className={ui.section}>
      <input type="hidden" name="email" value={email} />
      <button className={styles.enlace} disabled={recuperando}>{recuperando ? 'Enviando…' : 'No la recuerdo: enviar un enlace a mi correo'}</button>
      {correo && !recuperando && <p className={ui.alert} role="alert">{correo.mensaje}</p>}
    </form>)}
  </div>;
}
