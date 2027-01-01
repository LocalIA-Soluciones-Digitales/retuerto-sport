'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Briefcase, CalendarHeart, ChevronRight, CreditCard, IdCard, KeyRound, LayoutDashboard, MailCheck, Phone, Send, Shirt, Sparkles, Ticket,
  UserPlus, Users, type LucideIcon,
} from 'lucide-react';
import { entrarConContrasena, enviarEnlace, recuperarContrasena, solicitarAcceso } from '@/lib/gestion/acciones';
import styles from './acceso.module.css';
import { CampoContrasena } from './campo-contrasena';
import ui from './ui.module.css';

export type ModoAcceso = 'entrar' | 'olvidada' | 'primera' | 'solicitar';
interface Contacto { hours: string; areas: readonly { name: string; label: string; href: string }[] }
interface CampoEmail { email: string; setEmail: (v: string) => void }

const PASOS: Record<Exclude<ModoAcceso, 'entrar'>, [string, string][]> = {
  primera: [
    ['Escribe tu email', 'El mismo que diste al club.'],
    ['Abre el correo', 'Te llega un enlace. Puedes abrirlo en el móvil o en el ordenador.'],
    ['Elige tu contraseña', 'Y ya estás dentro. La próxima vez entras con ella.'],
  ],
  olvidada: [
    ['Escribe tu email', 'Con el que entras siempre.'],
    ['Abre el correo', 'Te llega un enlace. Puedes abrirlo en el móvil o en el ordenador.'],
    ['Pon una contraseña nueva', 'La antigua deja de valer en todos tus dispositivos.'],
  ],
  solicitar: [
    ['Cuéntanos quién eres', 'Solo lo necesario para reconocerte.'],
    ['El club lo revisa', 'La junta o secretaría comprueba tus datos.'],
    ['Recibes un correo', 'Con un enlace para entrar y elegir tu contraseña.'],
  ],
};

/** Entrada con email y contraseña; desde aquí se recupera, se crea la primera vez o se pide el alta al club. */
export function AccesoForm({ next, contacto, inicial = 'entrar' }: { next: string; contacto: Contacto; inicial?: ModoAcceso }) {
  const [modo, setModo] = useState<ModoAcceso>(inicial);
  // El email se conserva al cambiar de pantalla y cuando la contraseña falla.
  const [email, setEmail] = useState('');
  const [hecho, setHecho] = useState(false);
  const tarjeta = useRef<HTMLElement>(null);
  const movido = useRef(false);
  const campo = { email, setEmail };
  const ir = (m: ModoAcceso) => { movido.current = true; setHecho(false); setModo(m); };
  // Al cambiar de pantalla el foco va al título (en el móvil, las opciones quedan debajo).
  useEffect(() => {
    if (!movido.current) return;
    tarjeta.current?.querySelector('h2')?.focus({ preventScroll: true });
    tarjeta.current?.scrollIntoView({ block: 'nearest' });
  }, [modo, hecho]);
  const listo = () => { movido.current = true; setHecho(true); };

  return <div className={styles.split}>
    <section ref={tarjeta} className={`${ui.card} ${styles.tarjeta}`}>
      {modo !== 'entrar' && <button type="button" className={styles.volver} onClick={() => ir('entrar')}><ArrowLeft size={16} aria-hidden />Volver a entrar</button>}
      {modo === 'entrar' && <Entrar next={next} {...campo} olvidada={() => ir('olvidada')} />}
      {modo === 'primera' && <PedirCorreo key="primera" {...campo} accion={enviarEnlace} listo={listo} titulo="Crea tu contraseña" boton="Enviarme el enlace"
        enviado={<>Si el club tiene el email <strong>{email}</strong>, te llegará un enlace en un par de minutos.</>} solicitar={() => ir('solicitar')} />}
      {modo === 'olvidada' && <PedirCorreo key="olvidada" {...campo} accion={recuperarContrasena} listo={listo} titulo="Recupera tu contraseña" boton="Enviarme el enlace"
        enviado={<>Si <strong>{email}</strong> tiene cuenta, te llegará un enlace en un par de minutos.</>} solicitar={() => ir('solicitar')} />}
      {modo === 'solicitar' && <Solicitar {...campo} listo={listo} />}
    </section>

    {modo === 'entrar' ? <aside className={styles.lado} aria-label="Primera vez en la web">
      <h2 className={styles.ladoTitulo}>¿Primera vez aquí?</h2>
      <div className={styles.caminos}>
        <Camino icono={Sparkles} titulo="Es mi primera vez" texto="El club ya tiene mi email. Quiero crear mi contraseña." onClick={() => ir('primera')} />
        <Camino icono={UserPlus} titulo="No estoy dado de alta" texto="Quiero pedir acceso al club. Se tarda un minuto." onClick={() => ir('solicitar')} />
      </div>
      <h3 className={styles.ladoSub}>Qué puedes hacer dentro</h3>
      <ul className={styles.ventajas}>
        <li><CalendarHeart size={17} aria-hidden />Citas con el fisio</li>
        <li><CreditCard size={17} aria-hidden />Pagos e inscripciones</li>
        <li><Ticket size={17} aria-hidden />Reservas de lotería</li>
        <li><IdCard size={17} aria-hidden />Carnet de socio</li>
        <li><LayoutDashboard size={17} aria-hidden />Panel para el personal del club</li>
      </ul>
    </aside> : <aside className={styles.lado} aria-label="Cómo funciona">
      <h2 className={styles.ladoTitulo}>Cómo funciona</h2>
      <ol className={styles.pasos}>{PASOS[modo].map(([t, d], i) => {
        const estado = hecho ? (i === 0 ? 'hecho' : i === 1 ? 'actual' : undefined) : i === 0 ? 'actual' : undefined;
        return <li key={t} data-estado={estado} aria-current={estado === 'actual' ? 'step' : undefined}><strong>{t}</strong><span>{d}</span></li>;
      })}</ol>
      <div className={styles.ayuda}>
        <p><Phone size={16} aria-hidden />¿Prefieres llamar?</p>
        {contacto.areas.map(a => <span key={a.href}>{a.name}: <a href={a.href}>{a.label}</a></span>)}
        <span>{contacto.hours}</span>
      </div>
    </aside>}
  </div>;
}

function Camino({ icono: Icono, titulo, texto, onClick }: { icono: LucideIcon; titulo: string; texto: string; onClick: () => void }) {
  return <button type="button" className={styles.camino} onClick={onClick}>
    <i><Icono size={20} aria-hidden /></i>
    <span><strong>{titulo}</strong><small>{texto}</small></span>
    <ChevronRight size={18} aria-hidden />
  </button>;
}

const Titulo = ({ children }: { children: React.ReactNode }) => <h2 className={styles.titulo} tabIndex={-1}>{children}</h2>;

function Email({ email, setEmail }: CampoEmail) {
  return <label className={ui.field}>
    <span className={ui.label}>Email</span>
    <input className={ui.input} type="email" name="email" required autoComplete="username" inputMode="email" placeholder="nombre@ejemplo.com"
      value={email} onChange={e => setEmail(e.target.value)} />
  </label>;
}

function Entrar({ next, olvidada, ...campo }: CampoEmail & { next: string; olvidada: () => void }) {
  const [estado, entrar, entrando] = useActionState(entrarConContrasena, null);
  return <>
    <Titulo>Entrar</Titulo>
    <form action={entrar} className={styles.formulario}>
      <input type="hidden" name="next" value={next} />
      <Email {...campo} />
      <CampoContrasena etiqueta="Contraseña" name="password" autoComplete="current-password" />
      {estado && !estado.ok && !entrando && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={`${ui.btn} ${styles.principal}`} disabled={entrando}><KeyRound size={17} aria-hidden />{entrando ? 'Entrando…' : 'Entrar'}</button>
      <button type="button" className={styles.enlace} onClick={olvidada}>He olvidado la contraseña</button>
    </form>
  </>;
}

/** Pantalla final de cada camino: qué ha pasado y qué toca ahora. */
function Enviado({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <div className={styles.enviado} role="status">
    <i><MailCheck size={28} aria-hidden /></i>
    <Titulo>{titulo}</Titulo>
    {children}
  </div>;
}

function PedirCorreo({ accion, titulo, boton, enviado, listo, solicitar, ...campo }: CampoEmail & {
  accion: typeof enviarEnlace; titulo: string; boton: string; enviado: React.ReactNode; listo: () => void; solicitar: () => void;
}) {
  const [estado, enviar, enviando] = useActionState(async (previo: unknown, form: FormData) => {
    const r = await accion(previo, form);
    if (r.ok) listo();
    return r;
  }, null);
  if (estado?.ok) return <Enviado titulo="Mira tu correo">
    <p>{enviado}</p>
    <p className={styles.texto}>¿No llega? Mira en correo no deseado. Puede que el club tenga otro email tuyo: <button type="button" className={styles.enlace} onClick={solicitar}>pide el acceso</button></p>
  </Enviado>;
  return <>
    <Titulo>{titulo}</Titulo>
    <form action={enviar} className={styles.formulario}>
      <Email {...campo} />
      {estado && !enviando && <p className={ui.alert} role="alert">{estado.mensaje}</p>}
      <button className={`${ui.btn} ${styles.principal}`} disabled={enviando}><Send size={17} aria-hidden />{enviando ? 'Enviando…' : boton}</button>
    </form>
  </>;
}

const TIPOS: { clave: string; nombre: string; icono: LucideIcon; pregunta: string; ejemplo: string }[] = [
  { clave: 'familia', nombre: 'Familia', icono: Users, pregunta: 'Nombre del jugador o jugadora y su equipo', ejemplo: 'Ane Etxebarria, Alevín A' },
  { clave: 'jugador', nombre: 'Jugador/a', icono: Shirt, pregunta: 'En qué equipo juegas', ejemplo: 'Juvenil A' },
  { clave: 'socio', nombre: 'Socio/a', icono: IdCard, pregunta: 'Número de socio, si lo sabes', ejemplo: '123' },
  { clave: 'personal', nombre: 'Personal', icono: Briefcase, pregunta: 'Qué haces en el club', ejemplo: 'Entrenador del Cadete B' },
];

/** Solicitud de alta: llega al panel de la junta y de secretaría. */
function Solicitar({ listo, ...campo }: CampoEmail & { listo: () => void }) {
  const [tipo, setTipo] = useState(TIPOS[0]!);
  const [error, setError] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const [enviando, iniciar] = useTransition();
  // Sin `action`: React vaciaría los campos si la solicitud falla.
  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    iniciar(async () => {
      const r = await solicitarAcceso(form).catch(() => ({ ok: false, mensaje: 'No hay conexión. Inténtalo de nuevo.' }));
      if (!r.ok) { setError(r.mensaje); return; }
      setEnviada(true);
      listo();
    });
  };
  if (enviada) return <Enviado titulo="Solicitud enviada">
    <p>El club la revisará y te escribirá a <strong>{campo.email}</strong> con un enlace para entrar.</p>
    <p className={styles.texto}>Si el club ya tenía tu email, el enlace te llegará ahora mismo.</p>
  </Enviado>;
  return <>
    <Titulo>Pide tu acceso</Titulo>
    <form onSubmit={enviar} className={styles.formulario}>
      <fieldset className={styles.tipos}>
        <legend className={ui.label}>Soy…</legend>
        {TIPOS.map(t => <label key={t.clave} className={styles.tipo}>
          <input type="radio" name="tipo" value={t.clave} checked={t.clave === tipo.clave} onChange={() => setTipo(t)} />
          <t.icono size={20} aria-hidden /><span>{t.nombre}</span>
        </label>)}
      </fieldset>
      <label className={ui.field}><span className={ui.label}>Nombre y apellidos</span><input className={ui.input} name="nombre" required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label className={ui.field}><span className={ui.label}>{tipo.pregunta}</span>
        <input className={ui.input} name="detalle" maxLength={300} required={tipo.clave !== 'socio'} placeholder={`Ej.: ${tipo.ejemplo}`} /></label>
      <div className={styles.dos}>
        <Email {...campo} />
        <label className={ui.field}><span className={ui.label}>Teléfono (opcional)</span><input className={ui.input} type="tel" name="telefono" maxLength={30} autoComplete="tel" /></label>
      </div>
      <input className={styles.trampa} name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {error && <p className={ui.alert} role="alert">{error}</p>}
      <button className={`${ui.btn} ${styles.principal}`} disabled={enviando}><Send size={17} aria-hidden />{enviando ? 'Enviando…' : 'Enviar solicitud'}</button>
      <p className={ui.help}>Usaremos estos datos solo para darte acceso. <Link href="/privacidad">Privacidad</Link></p>
    </form>
  </>;
}
