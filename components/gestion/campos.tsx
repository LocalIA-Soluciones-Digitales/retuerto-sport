'use client';

import { useId, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Opcion, Opciones } from '@/lib/gestion/datos';
import type { Campo } from '@/lib/gestion/recursos';
import { ROLES } from '@/lib/gestion/roles';
import { CampoFotos } from './club/fotos';
import { TextoFormato } from './texto-formato';
import { opcionesDe, type Borrador } from './borrador';
import fm from './formulario.module.css';
import ui from './ui.module.css';

export { aBorrador, deBorrador, seVe, textoValor, type Borrador, type Fila } from './borrador';

/** Con pocas opciones se pulsan; con muchas, desplegable o buscador. */
const MAX_BOTONES = 7;
const MAX_LISTA = 12;

export function CampoInput({ c, valor, cambiar, ops, desactivado }: {
  c: Campo; valor: Borrador[string]; cambiar: (v: Borrador[string]) => void; ops: Opciones; desactivado?: boolean;
}) {
  const id = `campo-${c.clave}`;
  const nombre = c.etiqueta.replace(/ \(€\)$/, '');
  const etiqueta = <span className={ui.label}>{nombre}{c.requerido && <em> *</em>}</span>;
  const ayuda = c.ayuda && <span className={ui.help}>{c.ayuda}</span>;
  const lista = c.tipo === 'opcion' || c.tipo === 'ref' || c.tipo === 'refs' ? opcionesDe(c, ops) : [];
  const botones = c.tipo === 'opcion' && lista.length <= MAX_BOTONES;
  const clase = `${ui.field} ${c.ancho || botones || ['textarea', 'refs', 'roles', 'etiquetas'].includes(c.tipo) ? ui.fieldWide : ''}`;

  if (c.tipo === 'si_no') return <label className={`${clase} ${fm.interruptor}`}>
    <span className={fm.interruptorTexto}><b>{nombre}</b>{ayuda}</span>
    <input type="checkbox" role="switch" checked={Boolean(valor)} onChange={e => cambiar(e.target.checked)} disabled={desactivado} /><i aria-hidden />
  </label>;

  if (botones) return <fieldset className={`${clase} ${fm.campos}`}>
    <legend>{etiqueta}</legend>
    <div className={fm.opciones} role="radiogroup" aria-label={nombre}>{lista.map(o => {
      const on = String(valor) === o.id;
      return <button type="button" key={o.id} role="radio" aria-checked={on} disabled={desactivado} onClick={() => cambiar(on && !c.requerido && c.defecto === undefined ? '' : o.id)}>{on && <Check size={14} aria-hidden />}{o.label}</button>;
    })}</div>
    {ayuda}
  </fieldset>;

  if (c.tipo === 'refs' || c.tipo === 'roles') {
    const todas = c.tipo === 'roles' ? Object.entries(ROLES).map(([id, label]) => ({ id, label })) : lista;
    const sel = new Set(valor as string[]);
    return <fieldset className={`${clase} ${fm.campos}`}>
      <legend>{etiqueta}</legend>
      <div className={ui.chips}>{todas.map(o => <button type="button" key={o.id} className={ui.chip} aria-pressed={sel.has(o.id)} disabled={desactivado}
        onClick={() => cambiar(sel.has(o.id) ? [...sel].filter(x => x !== o.id) : [...sel, o.id])}>{o.label}</button>)}</div>
      {ayuda}
    </fieldset>;
  }

  if (c.tipo === 'fotos') return <CampoFotos tabla={c.clave === 'imagenes' ? 'avisos' : 'noticias'} clase={clase} etiqueta={etiqueta} ayuda={ayuda} valor={valor as string[]} cambiar={cambiar} desactivado={desactivado} />;
  if (c.tipo === 'etiquetas') return <Etiquetas c={c} clase={clase} etiqueta={etiqueta} ayuda={ayuda} valor={valor as string[]} cambiar={cambiar} desactivado={desactivado} />;
  if (c.tipo === 'ref' && lista.length > MAX_LISTA) return <div className={clase}><label htmlFor={id}>{etiqueta}</label>
    <Elegir id={id} lista={lista} valor={String(valor)} cambiar={cambiar} desactivado={desactivado} nombre={nombre} />{ayuda}</div>;

  if (c.formato) return <TextoFormato id={id} clase={clase} etiqueta={etiqueta} ayuda={ayuda} valor={String(valor)} cambiar={cambiar} desactivado={desactivado} max={c.max} />;

  let control: React.ReactNode;
  const comun = { id, disabled: desactivado, required: c.requerido, maxLength: c.max };
  switch (c.tipo) {
    case 'textarea':
      control = <textarea {...comun} className={ui.textarea} rows={4} placeholder={c.ejemplo} value={String(valor)} onChange={e => cambiar(e.target.value)} />;
      break;
    case 'opcion': case 'ref': {
      const grupos = [...new Set(lista.map(o => o.grupo).filter(Boolean))] as string[];
      control = <select id={id} disabled={desactivado} required={c.requerido} className={ui.select} value={String(valor)} onChange={e => cambiar(e.target.value)}>
        <option value="">{c.requerido ? 'Elige…' : '—'}</option>
        {grupos.length
          ? grupos.map(g => <optgroup key={g} label={g}>{lista.filter(o => o.grupo === g).map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</optgroup>)
              .concat(lista.filter(o => !o.grupo).map(o => <option key={o.id} value={o.id}>{o.label}</option>))
          : lista.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>;
      break;
    }
    case 'color':
      control = <input {...comun} type="color" className={ui.input} style={{ padding: 4, height: 40 }} value={String(valor) || '#7a1f3d'} onChange={e => cambiar(e.target.value)} />;
      break;
    case 'dinero':
      control = <span className={fm.euros}><input {...comun} className={ui.input} inputMode="decimal" placeholder="0,00" autoComplete="off" value={String(valor)} onChange={e => cambiar(e.target.value)} /><i aria-hidden>€</i></span>;
      break;
    default: {
      const tipos: Partial<Record<Campo['tipo'], string>> = { email: 'email', tel: 'tel', numero: 'number', fecha: 'date', fechahora: 'datetime-local', hora: 'time' };
      control = <input {...comun} className={`${ui.input} ${c.cifras ? fm.cifras : ''}`} type={tipos[c.tipo] ?? 'text'} value={String(valor)} placeholder={c.ejemplo} autoComplete="off"
        onChange={e => cambiar(c.cifras ? e.target.value.replace(/\D/g, '').slice(0, c.cifras) : e.target.value)}
        inputMode={c.cifras ? 'numeric' : undefined} step={c.tipo === 'fechahora' || c.tipo === 'hora' ? 300 : undefined} />;
    }
  }
  return <label className={clase} htmlFor={id}>{etiqueta}{control}{ayuda}</label>;
}

/** Etiquetas: se pulsan las habituales y se pueden escribir otras. */
function Etiquetas({ c, clase, etiqueta, ayuda, valor, cambiar, desactivado }: {
  c: Campo; clase: string; etiqueta: React.ReactNode; ayuda: React.ReactNode; valor: string[]; cambiar: (v: string[]) => void; desactivado?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const habituales = c.sugerencias ?? [];
  const anadir = () => {
    const nuevas = texto.split(',').map(t => t.trim()).filter(t => t && !valor.includes(t));
    if (nuevas.length) cambiar([...valor, ...new Set(nuevas)]);
    setTexto('');
  };
  // Las habituales se guardan en su orden (las tallas, de menor a mayor).
  const alternar = (t: string) => {
    const sel = valor.includes(t) ? valor.filter(x => x !== t) : [...valor, t];
    cambiar([...habituales.filter(h => sel.includes(h)), ...sel.filter(x => !habituales.includes(x))]);
  };
  return <fieldset className={`${clase} ${fm.campos}`}>
    <legend>{etiqueta}</legend>
    <div className={ui.chips}>
      {habituales.map(t => <button key={t} type="button" className={ui.chip} aria-pressed={valor.includes(t)} disabled={desactivado} onClick={() => alternar(t)}>{t}</button>)}
      {valor.filter(t => !habituales.includes(t)).map(t => <button key={t} type="button" className={ui.chip} aria-pressed disabled={desactivado} onClick={() => alternar(t)} aria-label={`Quitar ${t}`}>{t}<X size={13} aria-hidden /></button>)}
      {!desactivado && <input className={fm.otra} placeholder="Otra…" aria-label={`Añadir otra a ${c.etiqueta.toLowerCase()}`} value={texto} onChange={e => setTexto(e.target.value)} onBlur={anadir}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); anadir(); } }} />}
    </div>
    {ayuda}
  </fieldset>;
}

const plano = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Elegir de una lista larga (jugadores, familias…) escribiendo parte del nombre. */
export function Elegir({ id, lista, valor, cambiar, desactivado, nombre }: { id: string; lista: Opcion[]; valor: string; cambiar: (v: string) => void; desactivado?: boolean; nombre: string }) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [foco, setFoco] = useState(0);
  const cuadro = useId();
  const elegida = lista.find(o => o.id === valor);
  const q = plano(texto.trim());
  const encontradas = lista.filter(o => !q || q.split(/\s+/).every(p => plano(`${o.label} ${o.grupo ?? ''}`).includes(p)));
  const vistas = encontradas.slice(0, 40);
  const elegir = (o: Opcion | undefined) => { if (!o) return; cambiar(o.id); setTexto(''); setAbierto(false); };

  if (elegida || desactivado || valor) return <span className={fm.elegida} data-off={desactivado || undefined}>
    <span><b>{elegida?.label ?? (valor ? 'Ya no está activo' : '—')}</b>{elegida?.grupo && <small>{elegida.grupo}</small>}</span>
    {!desactivado && <button type="button" id={id} onClick={() => cambiar('')} aria-label={`Cambiar ${nombre.toLowerCase()}`}>Cambiar</button>}
  </span>;
  return <span className={fm.buscable} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false); }}>
    <input id={id} className={ui.input} role="combobox" aria-expanded={abierto} aria-controls={cuadro} aria-autocomplete="list" aria-activedescendant={abierto && vistas[foco] ? `${cuadro}-${foco}` : undefined}
      autoComplete="off" placeholder="Escribe para buscar…" value={texto} onFocus={() => setAbierto(true)} onClick={() => setAbierto(true)}
      onChange={e => { setTexto(e.target.value); setFoco(0); setAbierto(true); }}
      onKeyDown={e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setFoco(f => Math.min(f + 1, vistas.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco(f => Math.max(f - 1, 0)); }
        else if (e.key === 'Enter') { e.preventDefault(); if (abierto) elegir(vistas[foco]); }
        else if (e.key === 'Escape' && abierto) { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setAbierto(false); }
      }} />
    {abierto && <ul id={cuadro} role="listbox" aria-label={nombre} className={fm.lista}>
      {vistas.map((o, i) => <li key={o.id} id={`${cuadro}-${i}`} role="option" aria-selected={i === foco} onMouseDown={e => { e.preventDefault(); elegir(o); }}>
        <span>{o.label}</span>{o.grupo && <small>{o.grupo}</small>}</li>)}
      {!vistas.length && <li data-nada="">Nadie coincide con «{texto}».</li>}
      {encontradas.length > vistas.length && <li data-nada="">Y {encontradas.length - vistas.length} más: escribe algo más.</li>}
    </ul>}
  </span>;
}
