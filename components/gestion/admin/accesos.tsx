'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleCheck, Copy, KeyRound, Mail, MessageCircle, Phone, TriangleAlert, X } from 'lucide-react';
import { resolverAcceso } from '@/lib/gestion/acciones';
import { fechaCorta } from '@/lib/gestion/formato';
import { ROLES, type Rol } from '@/lib/gestion/roles';
import k from '../kit.module.css';
import { conColor } from '../color';
import ls from '../listas.module.css';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import styles from './accesos.module.css';

export interface Solicitud {
  id: string; nombre: string; email: string; telefono: string | null; tipo: 'familia' | 'jugador' | 'socio' | 'personal'; detalle: string | null;
  estado: 'pendiente' | 'aceptada' | 'rechazada'; resuelta_por: string | null; resuelta_at: string | null; created_at: string;
}
interface Familia { id: string; nombre: string; jugadores: string | null }
export interface Datos { pendientes: Solicitud[]; resueltas: Solicitud[]; familias: Familia[] }

const TIPO = { familia: ['Familia', '#1763c6'], jugador: ['Jugador/a', '#157a43'], socio: ['Socio/a', '#b87708'], personal: ['Personal del club', '#b4102f'] } as const;
interface Hecho { nombre: string; email: string; telefono: string | null; aceptada: boolean; fallo: string | null }

export function Accesos({ datos, roles }: { datos: Datos; roles: Rol[] }) {
  const [hecho, setHecho] = useState<Hecho | null>(null);
  return <>
    {hecho && <Resultado key={hecho.email} {...hecho} />}
    {datos.pendientes.length ? <ul className={styles.lista}>
      {datos.pendientes.map(s => <li key={s.id}><Ficha s={s} familias={datos.familias} roles={roles} hecho={setHecho} /></li>)}
    </ul> : <div className={k.vacio}><KeyRound size={34} aria-hidden /><strong>Nadie espera respuesta</strong><p>Cuando alguien pida entrar en la web, aparecerá aquí para que lo aceptes o lo rechaces.</p></div>}
    {datos.resueltas.length > 0 && <section className={ls.grupo} style={conColor('#64748b')}>
      <div className={ls.grupoCab}><h3>Ya respondidas</h3><small>Las últimas {datos.resueltas.length}</small></div>
      <ul className={ls.filas}>{datos.resueltas.map(s => <li key={s.id} className={`${ls.fila} ${styles.resuelta}`}>
        <span className={ls.quien}><Avatar nombre={s.nombre} /><span className={ls.texto}><strong>{s.nombre}</strong><small>{s.email}</small></span></span>
        <span className={ls.pill} style={conColor(TIPO[s.tipo][1])}>{TIPO[s.tipo][0]}</span>
        <span className={ls.dato}>{s.resuelta_por}{s.resuelta_at && <><br />{fechaCorta(s.resuelta_at)}</>}</span>
        <span className={ls.pill} style={conColor(s.estado === 'aceptada' ? '#157a43' : '#64748b')}>{s.estado === 'aceptada' ? <><Check size={13} aria-hidden />Aceptada</> : <><X size={13} aria-hidden />Rechazada</>}</span>
      </li>)}</ul>
    </section>}
  </>;
}

/** Tras resolver: si el correo no ha salido, se avisa a mano con el mensaje ya escrito. */
function Resultado({ nombre, email, telefono, aceptada, fallo }: Hecho) {
  const [copiado, setCopiado] = useState(false);
  if (!aceptada) return <p className={ui.notice} role="status">Solicitud de {nombre} rechazada. No se le ha enviado ningún correo.</p>;
  const mensaje = () => `Hola, ${nombre}. Ya tienes acceso a la web del Retuerto Sport. Entra en ${window.location.origin}/acceso?modo=primera con el email ${email} para crear tu contraseña.`;
  const movil = telefono?.replace(/\D/g, '').replace(/^(?=[67]\d{8}$)/, '34');
  return <div className={fallo ? ui.alert : ui.success} role="status">
    {fallo ? <TriangleAlert size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />}
    <div className={styles.resultado}>
      <p>{fallo ? <><strong>{nombre} ya tiene acceso, pero el correo no ha salido.</strong> Avísale tú: podrá crear su contraseña desde la web.</>
        : <><strong>{nombre} ya tiene acceso.</strong> Le hemos enviado un enlace a {email} para elegir su contraseña.</>}</p>
      <div className={ui.actions}>
        {movil && movil.length >= 11 && <button type="button" className={ui.btnSec} onClick={() => window.open(`https://wa.me/${movil}?text=${encodeURIComponent(mensaje())}`, '_blank', 'noopener')}><MessageCircle size={16} aria-hidden />Avisar por WhatsApp</button>}
        <button type="button" className={ui.btnSec} onClick={() => navigator.clipboard.writeText(mensaje()).then(() => setCopiado(true), () => {})}><Copy size={16} aria-hidden />{copiado ? 'Copiado' : 'Copiar mensaje'}</button>
      </div>
    </div>
  </div>;
}

const palabras = (t: string) => t.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z]+/).filter(p => p.length > 3);

function Ficha({ s, familias, roles, hecho }: { s: Solicitud; familias: Familia[]; roles: Rol[]; hecho: (h: Hecho) => void }) {
  const router = useRouter();
  const [paso, setPaso] = useState<'ver' | 'aceptar' | 'rechazar'>('ver');
  const [familia, setFamilia] = useState('');
  const [nombreFamilia, setNombreFamilia] = useState(`Familia de ${s.nombre}`);
  const [rol, setRol] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const personal = s.tipo === 'personal';
  // Familias que comparten algún apellido o nombre con la solicitud, primero.
  const buscadas = new Set(palabras(`${s.nombre} ${s.detalle ?? ''}`));
  const parecidas = familias.filter(f => palabras(`${f.nombre} ${f.jugadores ?? ''}`).some(p => p !== 'familia' && buscadas.has(p)));
  const opcion = (f: Familia) => <option key={f.id} value={f.id}>{f.nombre}{f.jugadores ? ` (${f.jugadores})` : ''}</option>;

  const resolver = (aceptar: boolean) => {
    setError(null);
    iniciar(async () => {
      const r = await resolverAcceso(s.id, aceptar, !aceptar ? {} : personal ? { rol } : familia ? { familia_id: familia } : { familia_nombre: nombreFamilia });
      if (!r.ok) { setError(r.error ?? 'No se ha podido guardar.'); return; }
      hecho({ nombre: s.nombre, email: s.email, telefono: s.telefono, aceptada: aceptar, fallo: r.data?.correo ?? null });
      router.refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return <article className={`${k.tarjeta} ${styles.ficha}`} style={conColor(TIPO[s.tipo][1])}>
    <header className={styles.cabecera}>
      <Avatar nombre={s.nombre} /><div><h2>{s.nombre}</h2><span>Pedida el {fechaCorta(s.created_at)}</span></div>
      <span className={k.etiqueta}>{TIPO[s.tipo][0]}</span>
    </header>
    {s.detalle && <p className={styles.detalle}>{s.detalle}</p>}
    <p className={styles.datos}>
      <a href={`mailto:${s.email}`}><Mail size={15} aria-hidden />{s.email}</a>
      {s.telefono && <a href={`tel:${s.telefono.replace(/[^\d+]/g, '')}`}><Phone size={15} aria-hidden />{s.telefono}</a>}
    </p>

    {paso === 'aceptar' && (personal ? <label className={ui.field}><span className={ui.label}>Función en el club</span>
      <select className={ui.select} value={rol} onChange={e => setRol(e.target.value)}><option value="">Elige una…</option>{roles.map(r => <option key={r} value={r}>{ROLES[r]}</option>)}</select>
      <span className={ui.help}>Decide qué secciones del panel podrá ver.</span></label>
      : <div className={ui.form}>
        <label className={ui.field}><span className={ui.label}>Familia</span>
          <select className={ui.select} value={familia} onChange={e => setFamilia(e.target.value)}>
            <option value="">Crear una familia nueva</option>
            {parecidas.length > 0 && <optgroup label="Puede ser una de estas">{parecidas.map(opcion)}</optgroup>}
            <optgroup label="Todas">{familias.filter(f => !parecidas.includes(f)).map(opcion)}</optgroup>
          </select></label>
        {!familia && <label className={ui.field}><span className={ui.label}>Nombre de la familia</span><input className={ui.input} value={nombreFamilia} maxLength={120} onChange={e => setNombreFamilia(e.target.value)} /></label>}
      </div>)}
    {paso === 'aceptar' && <p className={ui.notice}><TriangleAlert size={17} aria-hidden />{personal ? 'Acepta solo si conoces a esta persona y el email es suyo.'
      : familia ? 'Verá los jugadores, citas y pagos de esa familia. Acepta solo si conoces a esta persona.' : 'Después, asígnale sus jugadores en «Jugadores».'}</p>}
    {error && <p className={ui.alert} role="alert">{error}</p>}

    {personal && !roles.length ? <p className={ui.muted}>Las solicitudes de personal las resuelve la junta.</p> : <div className={k.tarjetaPie}>
      {paso === 'ver' && <>
        <button type="button" className={ui.btn} onClick={() => setPaso('aceptar')}><Check size={16} aria-hidden />Aceptar…</button>
        <button type="button" className={ui.btnSec} onClick={() => setPaso('rechazar')}><X size={16} aria-hidden />Rechazar</button></>}
      {paso === 'aceptar' && <button type="button" className={ui.btn} disabled={pendiente || (personal && !rol)} onClick={() => resolver(true)}><Check size={16} aria-hidden />{pendiente ? 'Guardando…' : 'Dar acceso y avisar'}</button>}
      {paso === 'rechazar' && <button type="button" className={ui.btnDanger} disabled={pendiente} onClick={() => resolver(false)}>{pendiente ? 'Guardando…' : 'Sí, rechazar'}</button>}
      {paso !== 'ver' && <button type="button" className={ui.btnGhost} disabled={pendiente} onClick={() => { setPaso('ver'); setError(null); }}>Cancelar</button>}
    </div>}
  </article>;
}
