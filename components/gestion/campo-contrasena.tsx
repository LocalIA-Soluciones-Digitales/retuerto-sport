'use client';

import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import styles from './acceso.module.css';
import ui from './ui.module.css';

/** Campo de contraseña con botón para verla y aviso de mayúsculas activadas. */
export function CampoContrasena({ etiqueta, ayuda, ...input }: { etiqueta: string; ayuda?: string; name: string; autoComplete: string; minLength?: number }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const mirar = (e: React.KeyboardEvent) => setMayusculas(e.getModifierState?.('CapsLock') ?? false);
  return <div className={ui.field}>
    <label className={ui.label} htmlFor={id}>{etiqueta}</label>
    <div className={styles.clave}>
      <input {...input} id={id} className={ui.input} type={visible ? 'text' : 'password'} required autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-describedby={ayuda || mayusculas ? `${id}-ayuda` : undefined} onKeyDown={mirar} onKeyUp={mirar} onBlur={() => setMayusculas(false)} />
      <button type="button" className={styles.ojo} onClick={() => setVisible(v => !v)} aria-controls={id}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
        {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
    {(ayuda || mayusculas) && <span id={`${id}-ayuda`} className={ui.help} role="status">{mayusculas ? 'Tienes las mayúsculas activadas.' : ayuda}</span>}
  </div>;
}
