'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BotMessageSquare, CalendarDays, ChevronRight, Download, HeartPulse, Phone, RotateCcw, Search, SendHorizontal, Trophy, Volleyball, X, type LucideIcon } from 'lucide-react';
import { completar } from '../lib/asistente-ayuda';
import { PREGUNTAS_INICIALES, type Contexto, type Enlace, type Respuesta, type Sugerencia } from '../lib/asistente-tipos';
import { InstallHelp } from './install';
import { useFavorites } from './preferences';
import styles from './asistente.module.css';

type Mensaje = { id: number; de: 'yo'; texto: string } | { id: number; de: 'club'; respuesta: Respuesta };
const ICONOS: Record<string, LucideIcon> = {
  'Instalar la app': Download, 'Próximo partido': CalendarDays, 'Últimos resultados': Trophy,
  Goleadores: Volleyball, 'Cita con el fisio': HeartPulse, Contacto: Phone,
};

function Accion({ enlace, alPulsar }: { enlace: Enlace; alPulsar: () => void }) {
  // Rutas internas con Link; teléfono, correo, mapas y descargas .ics, enlace normal.
  if (enlace.href.startsWith('/') && !enlace.href.endsWith('.ics')) return <Link href={enlace.href} onClick={alPulsar}>{enlace.label}</Link>;
  return <a href={enlace.href} {...(enlace.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{enlace.label}</a>;
}

/** Asistente de preguntas frecuentes. Las respuestas salen de reglas propias (lib/asistente.ts), sin IA. */
export function Asistente() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [equipos, setEquipos] = useState<string[]>([]);
  const [favorito] = useFavorites();
  const contexto = useRef<Contexto>({});
  const panel = useRef<HTMLElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  // Cada respuesta se enseña desde la pregunta que la provocó, no desde el final.
  useEffect(() => {
    if (!abierto || !mensajes.length) return;
    const preguntas = lista.current?.querySelectorAll<HTMLElement>('[data-de=yo]');
    const ultima = preguntas?.[preguntas.length - 1];
    if (ultima && lista.current) lista.current.scrollTop = ultima.offsetTop - 12;
  }, [mensajes, abierto]);

  // En el móvil el panel ocupa la pantalla: se ajusta a lo que deja libre el teclado y la página no se desplaza por detrás.
  useEffect(() => {
    if (!abierto) return;
    const movil = window.matchMedia('(max-width: 899px)');
    if (!movil.matches) { campo.current?.focus(); return; }
    panel.current?.focus();
    const visible = window.visualViewport;
    const ajustar = () => {
      panel.current?.style.setProperty('--alto', `${visible?.height ?? window.innerHeight}px`);
      panel.current?.style.setProperty('--arriba', `${visible?.offsetTop ?? 0}px`);
    };
    ajustar();
    visible?.addEventListener('resize', ajustar);
    visible?.addEventListener('scroll', ajustar);
    const previo = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      visible?.removeEventListener('resize', ajustar);
      visible?.removeEventListener('scroll', ajustar);
      document.documentElement.style.overflow = previo;
    };
  }, [abierto]);

  // Nombres de los equipos para completar lo que se escribe. Si falla, se propone el resto de preguntas.
  useEffect(() => {
    if (!abierto || equipos.length) return;
    let vigente = true;
    fetch('/api/asistente').then(r => r.ok ? r.json() : []).then((lista: string[]) => { if (vigente && lista.length) setEquipos(lista); }).catch(() => {});
    return () => { vigente = false; };
  }, [abierto, equipos.length]);

  function cerrar() { setAbierto(false); requestAnimationFrame(() => boton.current?.focus()); }
  const alNavegar = () => { if (window.matchMedia('(max-width: 899px)').matches) setAbierto(false); };

  async function preguntar(pregunta: string, jugador?: string) {
    const limpia = pregunta.trim();
    if (!limpia || pensando) return;
    setTexto('');
    setPensando(true);
    setMensajes(previos => [...previos, { id: previos.length, de: 'yo', texto: limpia }]);
    let respuesta: Respuesta;
    try {
      const r = await fetch('/api/asistente', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta: limpia, contexto: contexto.current, favorito, jugador }),
      });
      if (!r.ok) throw new Error(String(r.status));
      respuesta = await r.json() as Respuesta;
    } catch {
      respuesta = { texto: navigator.onLine ? 'No he podido responder. Inténtalo otra vez.' : 'No tienes conexión. Vuelve a preguntarme cuando la recuperes.', sugerencias: [{ label: 'Reintentar', pregunta: limpia, jugador }] };
    }
    if (respuesta.contexto) contexto.current = respuesta.contexto;
    setMensajes(previos => [...previos, { id: previos.length, de: 'club', respuesta }]);
    setPensando(false);
  }
  function reiniciar() { contexto.current = {}; setMensajes([]); campo.current?.focus(); }
  const propuestas = pensando ? [] : completar(texto, equipos);
  const opciones = (lista: Sugerencia[]) => <ul className={styles.opciones}>{lista.map((s, i) => {
    const Icono = ICONOS[s.label];
    return <li key={i}><button type="button" disabled={pensando} onClick={() => preguntar(s.pregunta, s.jugador)}>
      {Icono && <Icono size={18} aria-hidden />}<span>{s.label}</span><ChevronRight size={16} aria-hidden />
    </button></li>;
  })}</ul>;

  return <>
    {!abierto && <button ref={boton} type="button" className={styles.abrir} onClick={() => setAbierto(true)} aria-haspopup="dialog" aria-label="Abrir el chat de consultas" title="Chat de consultas"><BotMessageSquare size={30} strokeWidth={1.8} aria-hidden /></button>}
    {abierto && <section ref={panel} className={`rounded ${styles.panel}`} role="dialog" aria-labelledby="asistente-titulo" tabIndex={-1} onKeyDown={e => { if (e.key === 'Escape') cerrar(); }}>
      <header className={styles.cabecera}>
        <span className={`rounded ${styles.robot}`}><BotMessageSquare size={24} aria-hidden /></span>
        <div><h2 id="asistente-titulo">Asistente del club</h2><p>Respuestas automáticas</p></div>
        {mensajes.length > 0 && <button type="button" onClick={reiniciar} disabled={pensando} aria-label="Empezar de nuevo" title="Empezar de nuevo"><RotateCcw size={18} aria-hidden /></button>}
        <button type="button" onClick={cerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button>
      </header>
      <div ref={lista} className={styles.mensajes} role="log" aria-live="polite" aria-busy={pensando}>
        <div className={styles.inicio}>
          <p><strong>¿En qué podemos ayudarte?</strong>Escríbelo como lo dirías, por ejemplo «a qué hora juega el cadete B», o elige un tema.</p>
          {opciones(PREGUNTAS_INICIALES)}
        </div>
        {mensajes.map(m => m.de === 'yo'
          ? <p key={m.id} data-de="yo" className={`rounded ${styles.yo}`}><span className="sr-only">Tú: </span>{m.texto}</p>
          : <div key={m.id} className={`rounded ${styles.club}`}>
            <p>{m.respuesta.texto}</p>
            {m.respuesta.instalar && <InstallHelp />}
            {Boolean(m.respuesta.lineas?.length) && <ul className={styles.lineas}>{m.respuesta.lineas!.map((l, i) => <li key={i}>{l.href ? <Link href={l.href} onClick={alNavegar}><strong>{l.titulo}</strong><span>{l.detalle}</span><ChevronRight size={18} aria-hidden /></Link> : <><strong>{l.titulo}</strong><span>{l.detalle}</span></>}</li>)}</ul>}
            {Boolean(m.respuesta.enlaces?.length) && <p className={styles.enlaces}>{m.respuesta.enlaces!.map(e => <Accion key={e.href} enlace={e} alPulsar={alNavegar} />)}</p>}
            {Boolean(m.respuesta.sugerencias?.length) && opciones(m.respuesta.sugerencias!)}
          </div>)}
        {pensando && <p className={`rounded ${styles.club} ${styles.pensando}`}>Buscando…</p>}
      </div>
      {propuestas.length > 0 && <ul className={styles.propuestas} aria-label="Preguntas sugeridas">{propuestas.map(p => <li key={p.label}><button type="button" onClick={() => preguntar(p.pregunta)}><Search size={16} aria-hidden /><span>{p.label}</span></button></li>)}</ul>}
      <form className={`rounded ${styles.formulario}`} onSubmit={e => { e.preventDefault(); void preguntar(texto); }}>
        <input ref={campo} value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} aria-label="Tu pregunta" placeholder="Escribe tu pregunta" enterKeyHint="send" autoComplete="off" />
        <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar"><SendHorizontal size={19} aria-hidden /></button>
      </form>
    </section>}
  </>;
}
