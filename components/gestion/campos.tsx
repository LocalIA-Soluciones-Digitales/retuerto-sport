'use client';

import type { Opcion, Opciones } from '@/lib/gestion/datos';
import { euros, fecha, fechaHora, isoAMadrid, madridAIso } from '@/lib/gestion/formato';
import type { Campo, Recurso } from '@/lib/gestion/recursos';
import { ROLES, type Rol } from '@/lib/gestion/roles';
import ui from './ui.module.css';

export type Fila = Record<string, unknown> & { id?: string };
export type Borrador = Record<string, string | boolean | string[]>;

const opcionesDe = (c: Campo, ops: Opciones): Opcion[] => c.ref ? ops[c.ref] ?? [] : (c.opciones ?? []).map(([id, label]) => ({ id, label }));

/** Texto de un valor para tablas y fichas. */
export function textoValor(c: Campo, v: unknown, ops: Opciones): string {
  if (v === null || v === undefined || v === '') return '—';
  switch (c.tipo) {
    case 'dinero': return euros(v as number);
    case 'fecha': return fecha(String(v));
    case 'fechahora': return fechaHora(String(v));
    case 'hora': return String(v).slice(0, 5);
    case 'si_no': return v ? 'Sí' : 'No';
    case 'opcion': case 'ref': return opcionesDe(c, ops).find(o => String(o.id) === String(v))?.label ?? (c.ref ? '—' : String(v));
    case 'refs': return (v as string[]).map(id => opcionesDe(c, ops).find(o => o.id === id)?.label ?? '?').join(', ') || '—';
    case 'etiquetas': return (v as string[]).join(', ') || '—';
    case 'roles': return (v as Rol[]).map(r => ROLES[r] ?? r).join(', ') || '—';
    default: return String(v);
  }
}

/** Fila → valores del formulario. */
export function aBorrador(r: Recurso, fila: Fila | null, fijos: Record<string, unknown> = {}): Borrador {
  const b: Borrador = {};
  for (const c of r.campos) {
    const v = fila ? fila[c.clave] : fijos[c.clave] ?? c.defecto;
    switch (c.tipo) {
      case 'si_no': b[c.clave] = Boolean(v); break;
      case 'refs': case 'etiquetas': case 'roles': b[c.clave] = Array.isArray(v) ? v.map(String) : []; break;
      case 'dinero': b[c.clave] = v === null || v === undefined || v === '' ? '' : (Number(v) / 100).toFixed(2).replace('.', ','); break;
      case 'fechahora': b[c.clave] = isoAMadrid(v as string | null); break;
      case 'hora': b[c.clave] = v ? String(v).slice(0, 5) : ''; break;
      default: b[c.clave] = v === null || v === undefined ? '' : String(v);
    }
  }
  return b;
}

/** Valores del formulario → datos para guardar. Devuelve el error del primer campo inválido. */
export function deBorrador(r: Recurso, b: Borrador, creando: boolean): { datos: Record<string, unknown>; error?: string } {
  const datos: Record<string, unknown> = {};
  for (const c of r.campos) {
    if (c.soloLectura || (c.soloAlCrear && !creando)) continue;
    const v = b[c.clave];
    const vacio = v === '' || v === undefined || (Array.isArray(v) && c.tipo !== 'refs' && c.tipo !== 'etiquetas' && !v.length);
    if (c.requerido && vacio) return { datos, error: `Falta «${c.etiqueta}».` };
    switch (c.tipo) {
      case 'si_no': datos[c.clave] = Boolean(v); break;
      case 'refs': case 'roles': datos[c.clave] = v; break;
      case 'etiquetas': datos[c.clave] = Array.isArray(v) ? v : String(v).split(',').map(x => x.trim()).filter(Boolean); break;
      case 'numero': {
        if (vacio) { datos[c.clave] = null; break; }
        const n = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(n)) return { datos, error: `«${c.etiqueta}» debe ser un número.` };
        datos[c.clave] = n;
        break;
      }
      case 'dinero': {
        if (vacio) { datos[c.clave] = null; break; }
        const n = Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
        if (!Number.isFinite(n) || n < 0) return { datos, error: `«${c.etiqueta}» debe ser un importe en euros.` };
        datos[c.clave] = Math.round(n * 100);
        break;
      }
      case 'fechahora': datos[c.clave] = vacio ? null : madridAIso(String(v)); break;
      default: datos[c.clave] = vacio ? null : v;
    }
  }
  return { datos };
}

export function CampoInput({ c, valor, cambiar, ops, desactivado }: {
  c: Campo; valor: Borrador[string]; cambiar: (v: Borrador[string]) => void; ops: Opciones; desactivado?: boolean;
}) {
  const id = `campo-${c.clave}`;
  const etiqueta = <span className={ui.label}>{c.etiqueta}{c.requerido && <em> *</em>}</span>;
  const ayuda = c.ayuda && <span className={ui.help}>{c.ayuda}</span>;
  const clase = `${ui.field} ${c.ancho || c.tipo === 'textarea' || c.tipo === 'refs' || c.tipo === 'roles' ? ui.fieldWide : ''}`;

  if (c.tipo === 'si_no') return <div className={clase}>
    <label className={ui.check}><input type="checkbox" checked={Boolean(valor)} onChange={e => cambiar(e.target.checked)} disabled={desactivado} />{c.etiqueta}</label>
    {ayuda}
  </div>;

  if (c.tipo === 'refs' || c.tipo === 'roles') {
    const lista = c.tipo === 'roles' ? Object.entries(ROLES).map(([id, label]) => ({ id, label })) : opcionesDe(c, ops);
    const sel = new Set(valor as string[]);
    return <fieldset className={clase} style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className={ui.label} style={{ marginBottom: 6 }}>{c.etiqueta}</legend>
      <div className={ui.chips}>{lista.map(o => <button type="button" key={o.id} className={ui.chip} aria-pressed={sel.has(o.id)} disabled={desactivado}
        onClick={() => cambiar(sel.has(o.id) ? [...sel].filter(x => x !== o.id) : [...sel, o.id])}>{o.label}</button>)}</div>
      {ayuda}
    </fieldset>;
  }

  let control: React.ReactNode;
  const comun = { id, disabled: desactivado, required: c.requerido };
  switch (c.tipo) {
    case 'textarea':
      control = <textarea {...comun} className={ui.textarea} value={String(valor)} onChange={e => cambiar(e.target.value)} />;
      break;
    case 'opcion': case 'ref': {
      const lista = opcionesDe(c, ops);
      const grupos = [...new Set(lista.map(o => o.grupo).filter(Boolean))] as string[];
      control = <select {...comun} className={ui.select} value={String(valor)} onChange={e => cambiar(e.target.value)}>
        <option value="">{c.requerido ? 'Elige…' : '—'}</option>
        {grupos.length
          ? grupos.map(g => <optgroup key={g} label={g}>{lista.filter(o => o.grupo === g).map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</optgroup>)
              .concat(lista.filter(o => !o.grupo).map(o => <option key={o.id} value={o.id}>{o.label}</option>))
          : lista.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>;
      break;
    }
    case 'etiquetas':
      control = <input {...comun} className={ui.input} value={Array.isArray(valor) ? valor.join(', ') : String(valor)} onChange={e => cambiar(e.target.value.split(',').map(x => x.trimStart()))} />;
      break;
    case 'color':
      control = <input {...comun} type="color" className={ui.input} style={{ padding: 4, height: 40 }} value={String(valor) || '#7a1f3d'} onChange={e => cambiar(e.target.value)} />;
      break;
    default: {
      const tipos: Partial<Record<Campo['tipo'], string>> = { email: 'email', tel: 'tel', numero: 'number', fecha: 'date', fechahora: 'datetime-local', hora: 'time' };
      control = <input {...comun} className={ui.input} type={tipos[c.tipo] ?? 'text'} value={String(valor)} onChange={e => cambiar(e.target.value)}
        inputMode={c.tipo === 'dinero' ? 'decimal' : undefined} step={c.tipo === 'fechahora' || c.tipo === 'hora' ? 300 : undefined} placeholder={c.tipo === 'dinero' ? '0,00' : undefined} />;
    }
  }
  return <label className={clase} htmlFor={id}>{etiqueta}{control}{ayuda}</label>;
}
