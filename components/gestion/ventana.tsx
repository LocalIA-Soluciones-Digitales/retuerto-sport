'use client';

import { useEffect, useRef } from 'react';
import { Check, X, type LucideIcon } from 'lucide-react';
import { conColor } from './color';
import fm from './formulario.module.css';
import ui from './ui.module.css';

const ENFOCABLES = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/**
 * Ventana centrada del panel: cabecera con icono y X, cuerpo en bloques, al lado un resumen si lo hay, y los botones abajo.
 * Se cierra con la X, con Escape o pulsando fuera. Con `enviar` es un formulario.
 */
export function Ventana({ titulo, nota, Icono, color, cerrar, enviar, lado, tituloLado = 'Resumen', error, izquierda, acciones, enfocar, children }: {
  titulo: string; nota?: React.ReactNode; Icono: LucideIcon; color: string; cerrar: () => void; enviar?: () => void;
  lado?: React.ReactNode; tituloLado?: string; error?: string | null; /** Abajo a la izquierda (borrar…). */ izquierda?: React.ReactNode; acciones: React.ReactNode;
  /** Al abrir, el cursor va al primer campo de texto (en el móvil no, para que no salte el teclado). */ enfocar?: boolean; children: React.ReactNode;
}) {
  const caja = useRef<HTMLFormElement & HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return cerrar();
      if (e.key !== 'Tab' || !caja.current) return;
      // El tabulador no se escapa a la página de detrás.
      const l = [...caja.current.querySelectorAll<HTMLElement>(ENFOCABLES)].filter(x => x.offsetParent !== null), a = document.activeElement;
      if (!l.length) return;
      if (e.shiftKey ? a === l[0] || a === caja.current : a === l.at(-1)) { e.preventDefault(); (e.shiftKey ? l.at(-1)! : l[0]!).focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cerrar]);
  // Al abrir, el foco entra en la ventana y la página de detrás no se mueve; al cerrar, vuelve al botón que la abrió.
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, raiz = document.documentElement, previo = raiz.style.overflow;
    raiz.style.overflow = 'hidden';
    const primero = enfocar && window.matchMedia('(min-width: 760px)').matches
      ? caja.current?.querySelector<HTMLElement>('input[type=text]:not(:disabled):not([role=combobox])') : null;
    (primero ?? caja.current)?.focus({ preventScroll: true });
    return () => { raiz.style.overflow = previo; antes?.focus?.({ preventScroll: true }); };
  }, [enfocar]);

  const comun = { ref: caja, tabIndex: -1, className: fm.ficha, 'data-previa': lado ? '' : undefined, style: conColor(color), role: 'dialog', 'aria-modal': true, 'aria-label': titulo } as const;
  const dentro = <>
    <header className={fm.cab}>
      <span className={fm.icono}><Icono size={22} aria-hidden /></span>
      <div><h2>{titulo}</h2>{nota && <p>{nota}</p>}</div>
      <button type="button" className={fm.cerrar} onClick={cerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button>
    </header>
    <div className={fm.cuerpo}>
      {lado && <aside className={fm.previa} aria-label={tituloLado}><span className={fm.previaTitulo}>{tituloLado}</span>{lado}</aside>}
      <div className={fm.bloques}>{children}</div>
    </div>
    <footer className={fm.pie}>
      {error && <p className={ui.alert} role="alert">{error}</p>}
      {izquierda ?? <span />}
      <span className={ui.actions}>{acciones}</span>
    </footer>
  </>;
  return <div className={fm.fondo} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    {enviar ? <form {...comun} onSubmit={e => { e.preventDefault(); enviar(); }}>{dentro}</form> : <div {...comun}>{dentro}</div>}
  </div>;
}

export function Bloque({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return <section className={fm.bloque}><h3>{titulo}{extra && <small>{extra}</small>}</h3>{children}</section>;
}

/** Pocas opciones: se pulsan en vez de abrir un desplegable. */
export function Botones<T extends string | number>({ etiqueta, valor, cambiar, opciones, ayuda }: {
  etiqueta: string; valor: T; cambiar: (v: T) => void; opciones: readonly (readonly [T, string])[]; ayuda?: React.ReactNode;
}) {
  return <fieldset className={`${ui.field} ${ui.fieldWide} ${fm.campos}`}>
    <legend><span className={ui.label}>{etiqueta}</span></legend>
    <div className={fm.opciones} role="radiogroup" aria-label={etiqueta}>{opciones.map(([v, l]) => <button type="button" key={v} role="radio" aria-checked={v === valor} onClick={() => cambiar(v)}>
      {v === valor && <Check size={14} aria-hidden />}{l}</button>)}</div>
    {ayuda && <span className={ui.help}>{ayuda}</span>}
  </fieldset>;
}

export function Interruptor({ titulo, ayuda, valor, cambiar }: { titulo: string; ayuda?: string; valor: boolean; cambiar: (v: boolean) => void }) {
  return <label className={`${ui.field} ${fm.interruptor}`}>
    <span className={fm.interruptorTexto}><b>{titulo}</b>{ayuda && <span className={ui.help}>{ayuda}</span>}</span>
    <input type="checkbox" role="switch" checked={valor} onChange={e => cambiar(e.target.checked)} /><i aria-hidden />
  </label>;
}

/** Tarjeta con lo importante en grande y el detalle en líneas. Las líneas vacías no salen. */
export function Tarjeta({ arriba, grande, abajo, lineas = [], total, children }: {
  arriba?: React.ReactNode; grande: React.ReactNode; abajo?: React.ReactNode; lineas?: readonly (readonly [string, React.ReactNode])[];
  total?: { texto: string; valor: React.ReactNode; tono: 'bien' | 'mal' }; children?: React.ReactNode;
}) {
  const con = lineas.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false);
  return <div className={fm.tarjeta}>
    <div className={fm.tarjetaCab}>{arriba && <small>{arriba}</small>}<b>{grande}</b>{abajo && <span>{abajo}</span>}</div>
    {con.length > 0 && <dl>{con.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>}
    {total && <p className={fm.total} data-tono={total.tono}><span>{total.texto}</span><b>{total.valor}</b></p>}
    {children && <div className={fm.tarjetaPie}>{children}</div>}
  </div>;
}
