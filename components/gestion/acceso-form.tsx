'use client';

import { useActionState, useState } from 'react';
import { ArrowLeft, CircleCheck, KeyRound, Mail, UserPlus } from 'lucide-react';
import { entrarConContrasena, enviarEnlace, recuperarContrasena } from '@/lib/gestion/acciones';
import styles from './acceso.module.css';
import { CampoContrasena } from './campo-contrasena';
import ui from './ui.module.css';

type Modo = 'entrar' | 'olvidada' | 'primera' | 'solicitar';
interface Contacto { email: string; hours: string; areas: readonly { name: string; label: string; href: string }[] }
interface CampoEmail { email: string; setEmail: (v: string) => void }

/** Entrada con email y contraseña; desde aquí se recupera, se crea la primera vez o se pide el alta al club. */
export function AccesoForm({ next, contacto }: { next: string; contacto: Contacto }) {
  const [modo, setModo] = useState<Modo>('entrar');
  // El email se conserva al cambiar de pantalla y cuando la contraseña falla.
  const [email, setEmail] = useState('');
  const campo = { email, setEmail };

  if (modo === 'entrar') return <Entrar next={next} {...campo} ir={setModo} />;
  return <div className={ui.section}>
    {modo === 'olvidada' && <PedirCorreo key="olvidada" {...campo} accion={recuperarContrasena} titulo="Contraseña olvidada" boton="Enviarme el enlace"
      texto="Te enviamos a tu correo un enlace para poner una contraseña nueva." />}
    {modo === 'primera' && <PedirCorreo key="primera" {...campo} accion={enviarEnlace} titulo="Crear contraseña" boton="Enviarme el enlace"
      texto="Escribe el email que diste al club. Te enviamos un enlace para entrar y crear tu contraseña." />}
    {modo === 'solicitar' && <Solicitar {...campo} contacto={contacto} />}
    <button type="button" className={ui.btnGhost} onClick={() => setModo('entrar')}><ArrowLeft size={16} aria-hidden />Volver a entrar</button>
  </div>;
}

function Email({ email, setEmail }: CampoEmail) {
  return <label className={ui.field}>
    <span className={ui.label}>Email</span>
    <input className={ui.input} type="email" name="email" required autoComplete="username" inputMode="email" placeholder="nombre@ejemplo.com"
      value={email} onChange={e => setEmail(e.target.value)} />
  </label>;
}

function Entrar({ next, ir, ...campo }: CampoEmail & { next: string; ir: (m: Modo) => void }) {
  const [estado, entrar, entrando] = useActionState(entrarConContrasena, null);
  return <div className={ui.section}>
    <h2 className={styles.titulo}>Entrar</h2>
    <form action={entrar} className={ui.section}>
      <input type="hidden" name="next" value={next} />
      <Email {...campo} />
      <CampoContrasena etiqueta="Contraseña" name="password" autoComplete="current-password" />
      {estado && !estado.ok && !entrando && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={ui.btn} disabled={entrando}><KeyRound size={17} aria-hidden />{entrando ? 'Entrando…' : 'Entrar'}</button>
      <button type="button" className={styles.enlace} onClick={() => ir('olvidada')}>He olvidado la contraseña</button>
    </form>
    <div className={styles.sinCuenta}>
      <p>¿Todavía no tienes contraseña?</p>
      <div className={styles.opciones}>
        <button type="button" className={ui.btnSec} onClick={() => ir('primera')}><Mail size={16} aria-hidden />Crear mi contraseña</button>
        <button type="button" className={ui.btnSec} onClick={() => ir('solicitar')}><UserPlus size={16} aria-hidden />Solicitar acceso</button>
      </div>
      <span className={ui.help}>Créala si el club ya tiene tu email. Si no, solicita el acceso.</span>
    </div>
  </div>;
}

function PedirCorreo({ accion, titulo, texto, boton, ...campo }: CampoEmail & { accion: typeof enviarEnlace; titulo: string; texto: string; boton: string }) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  return <>
    <h2 className={styles.titulo}>{titulo}</h2>
    {estado?.ok ? <>
      <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />{estado.mensaje}</p>
      <p className={styles.texto}>¿No te llega? Mira en correo no deseado. Puede que el club tenga otro email tuyo: en ese caso, solicita el acceso.</p>
    </> : <form action={enviar} className={ui.section}>
      <p className={styles.texto}>{texto}</p>
      <Email {...campo} />
      {estado && !enviando && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={ui.btn} disabled={enviando}><Mail size={17} aria-hidden />{enviando ? 'Enviando…' : boton}</button>
    </form>}
  </>;
}

/** Solicitud de alta: prepara el correo a secretaría en el programa de la persona. La web no guarda estos datos. */
function Solicitar({ contacto, ...campo }: CampoEmail & { contacto: Contacto }) {
  const [preparado, setPreparado] = useState(false);
  const preparar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (n: string) => String(f.get(n) ?? '').trim();
    const cuerpo = ['Hola, quiero acceso a la web del club.', '', `Nombre: ${v('nombre')}`, `Email para entrar: ${v('email')}`, `Soy: ${v('tipo')}`,
      ...(v('detalle') ? [`Jugador y equipo, o función: ${v('detalle')}`] : []), ...(v('telefono') ? [`Teléfono: ${v('telefono')}`] : []), '', 'Gracias.'].join('\r\n');
    window.location.href = `mailto:${contacto.email}?subject=${encodeURIComponent('Solicitud de acceso a la web')}&body=${encodeURIComponent(cuerpo)}`;
    setPreparado(true);
  };
  return <>
    <h2 className={styles.titulo}>Solicitar acceso</h2>
    <p className={styles.texto}>Rellena tus datos y se abrirá un correo para el club, listo para enviar. Cuando te den de alta, vuelve aquí y pulsa «Crear mi contraseña».</p>
    <form onSubmit={preparar} className={ui.section}>
      <label className={ui.field}><span className={ui.label}>Nombre y apellidos</span><input className={ui.input} name="nombre" required autoComplete="name" /></label>
      <Email {...campo} />
      <label className={ui.field}><span className={ui.label}>Soy</span>
        <select className={ui.select} name="tipo"><option>Familia de un jugador o jugadora</option><option>Jugador o jugadora</option><option>Socio o socia</option><option>Personal del club</option></select></label>
      <label className={ui.field}><span className={ui.label}>Jugador y equipo, o tu función (opcional)</span><input className={ui.input} name="detalle" /></label>
      <label className={ui.field}><span className={ui.label}>Teléfono (opcional)</span><input className={ui.input} type="tel" name="telefono" autoComplete="tel" /></label>
      <button className={ui.btn}><Mail size={17} aria-hidden />Preparar el correo</button>
    </form>
    {preparado && <p className={ui.notice} role="status">Falta enviarlo desde tu programa de correo. Si no se ha abierto, escribe a la dirección de abajo.</p>}
    <p className={`${styles.texto} ${styles.contacto}`}>También puedes escribir a <a href={`mailto:${contacto.email}`}>{contacto.email}</a> o llamar: {contacto.areas.map((a, i) => <span key={a.href}>{i > 0 && ' · '}{a.name} <a href={a.href}>{a.label}</a></span>)}. {contacto.hours}.</p>
  </>;
}
