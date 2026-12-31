'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, BotMessageSquare, X } from 'lucide-react';
import { PREGUNTAS_INICIALES, type Contexto, type Enlace, type Respuesta, type Sugerencia } from '../lib/asistente-tipos';
import { InstallHelp } from './install';
import { update, useFavorites, usePreference } from './preferences';
import styles from './asistente.module.css';

type Mensaje = { id: number; de: 'yo'; texto: string } | { id: number; de: 'club'; respuesta: Respuesta };
const SALUDO: Mensaje = { id: 0, de: 'club', respuesta: { texto: '¡Aúpa! Pregúntame por partidos, resultados, goles, el fisio o cómo instalar la app.', sugerencias: PREGUNTAS_INICIALES } };

function Accion({ enlace, alPulsar }: { enlace: Enlace; alPulsar: () => void }) {
  // Rutas internas con Link; teléfono, correo, mapas y descargas .ics, enlace normal.
  if (enlace.href.startsWith('/') && !enlace.href.endsWith('.ics')) return <Link href={enlace.href} onClick={alPulsar}>{enlace.label}</Link>;
  return <a href={enlace.href} {...(enlace.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{enlace.label}</a>;
}

const AVISO = 'retuerto-asistente-aviso';

/** Asistente de preguntas frecuentes. Las respuestas salen de reglas propias (lib/asistente.ts), sin IA. */
export function Asistente() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([SALUDO]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [favorito] = useFavorites();
  // El saludo junto al botón sale una vez; al cerrarlo o abrir el chat no vuelve.
  const saludado = usePreference(AVISO, '') === '1';
  const [aviso, setAviso] = useState(false);
  const contexto = useRef<Contexto>({});
  const panel = useRef<HTMLElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const espera = window.setTimeout(() => setAviso(true), 3000);
    return () => window.clearTimeout(espera);
  }, []);

  // Cada respuesta se enseña desde la pregunta que la provocó, no desde el final.
  useEffect(() => {
    if (!abierto || mensajes.length < 2) return;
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

  function abrir() { update(AVISO, '1'); setAbierto(true); }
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
  const elegir = (s: Sugerencia) => preguntar(s.pregunta, s.jugador);

  return <>
    {!abierto && <div className={styles.lanzador}>
      {aviso && !saludado && <div className={`rounded ${styles.aviso}`}>
        <button type="button" className={styles.avisoTexto} onClick={abrir}><strong>¿Tienes alguna duda?</strong><span>Pregúntame por partidos, goles, el fisio…</span></button>
        <button type="button" className={styles.avisoCerrar} aria-label="Cerrar aviso" onClick={() => update(AVISO, '1')}><X size={16} aria-hidden /></button>
      </div>}
      <button ref={boton} type="button" className={styles.abrir} onClick={abrir} aria-haspopup="dialog" aria-label="Abrir el chat de consultas" title="Chat de consultas"><BotMessageSquare size={30} strokeWidth={1.8} aria-hidden /></button>
    </div>}
    {abierto && <section ref={panel} className={`rounded ${styles.panel}`} role="dialog" aria-labelledby="asistente-titulo" tabIndex={-1} onKeyDown={e => { if (e.key === 'Escape') cerrar(); }}>
      <header className={styles.cabecera}>
        <span className={`rounded ${styles.robot}`}><BotMessageSquare size={24} aria-hidden /></span>
        <div><h2 id="asistente-titulo">Asistente del club</h2><p>Consultas y dudas, respuesta automática</p></div>
        <button type="button" onClick={cerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button>
      </header>
      <div ref={lista} className={styles.mensajes} role="log" aria-live="polite" aria-busy={pensando}>
        {mensajes.map(m => m.de === 'yo'
          ? <p key={m.id} data-de="yo" className={`rounded ${styles.yo}`}><span className="sr-only">Tú: </span>{m.texto}</p>
          : <div key={m.id} className={`rounded ${styles.club}`}>
            <p>{m.respuesta.texto}</p>
            {m.respuesta.instalar && <InstallHelp />}
            {Boolean(m.respuesta.lineas?.length) && <ul className={styles.lineas}>{m.respuesta.lineas!.map((l, i) => <li key={i}><strong>{l.titulo}</strong><span>{l.detalle}</span></li>)}</ul>}
            {Boolean(m.respuesta.enlaces?.length) && <p className={styles.enlaces}>{m.respuesta.enlaces!.map(e => <Accion key={e.href} enlace={e} alPulsar={alNavegar} />)}</p>}
            {Boolean(m.respuesta.sugerencias?.length) && <div className={styles.sugerencias}>{m.respuesta.sugerencias!.map((s, i) => <button key={i} type="button" disabled={pensando} onClick={() => elegir(s)}>{s.label}</button>)}</div>}
          </div>)}
        {pensando && <p className={`rounded ${styles.club}`}>Buscando…</p>}
      </div>
      <form className={styles.formulario} onSubmit={e => { e.preventDefault(); void preguntar(texto); }}>
        <input ref={campo} value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} aria-label="Tu pregunta" placeholder="¿Cuándo juega el cadete A?" enterKeyHint="send" autoComplete="off" />
        <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar"><ArrowUp size={20} aria-hidden /></button>
      </form>
    </section>}
  </>;
}
