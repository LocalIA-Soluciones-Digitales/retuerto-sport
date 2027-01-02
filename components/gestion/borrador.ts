// De la fila al formulario y vuelta. Puro: se puede probar sin navegador.
import type { Opcion, Opciones } from '@/lib/gestion/datos';
import { euros, fecha, fechaHora, isoAMadrid, madridAIso } from '@/lib/gestion/formato';
import { SUBIENDO } from '@/lib/gestion/imagen';
import type { Campo, Recurso } from '@/lib/gestion/recursos';
import { ROLES, type Rol } from '@/lib/gestion/roles';

export type Fila = Record<string, unknown> & { id?: string };
export type Borrador = Record<string, string | boolean | string[]>;

export const opcionesDe = (c: Campo, ops: Opciones): Opcion[] => c.ref ? ops[c.ref] ?? [] : (c.opciones ?? []).map(([id, label]) => ({ id, label }));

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
      case 'refs': case 'etiquetas': case 'roles': case 'fotos': b[c.clave] = Array.isArray(v) ? v.map(String) : []; break;
      case 'dinero': b[c.clave] = v === null || v === undefined || v === '' ? '' : (Number(v) / 100).toFixed(2).replace('.', ','); break;
      case 'fechahora': b[c.clave] = isoAMadrid(v as string | null); break;
      case 'hora': b[c.clave] = v ? String(v).slice(0, 5) : ''; break;
      default: b[c.clave] = v === null || v === undefined ? '' : String(v);
    }
  }
  return b;
}

/** ¿Se pide este campo con lo que hay puesto en el formulario? */
export const seVe = (c: Campo, b: Borrador) => !c.si || b[c.si.campo] === c.si.valor;

/** Valores del formulario → datos para guardar. Devuelve el error del primer campo inválido. */
export function deBorrador(r: Recurso, b: Borrador, creando: boolean): { datos: Record<string, unknown>; error?: string } {
  const datos: Record<string, unknown> = {};
  for (const c of r.campos) {
    if (c.soloLectura || (c.soloAlCrear && !creando)) continue;
    if (!seVe(c, b)) { if (c.defecto === undefined) datos[c.clave] = null; continue; }
    const v = b[c.clave];
    const vacio = v === '' || v === undefined || (Array.isArray(v) && c.tipo !== 'refs' && c.tipo !== 'etiquetas' && c.tipo !== 'fotos' && !v.length);
    if (c.requerido && vacio) return { datos, error: `Falta «${c.etiqueta}».` };
    switch (c.tipo) {
      case 'si_no': datos[c.clave] = Boolean(v); break;
      case 'refs': case 'roles': datos[c.clave] = v; break;
      case 'fotos':
        if ((v as string[]).some(id => id.startsWith(SUBIENDO))) return { datos, error: 'Espera un momento: todavía se están subiendo las fotos.' };
        datos[c.clave] = v;
        break;
      case 'etiquetas': datos[c.clave] = Array.isArray(v) ? v : String(v).split(',').map(x => x.trim()).filter(Boolean); break;
      case 'numero': {
        if (vacio) { datos[c.clave] = typeof c.defecto === 'number' ? c.defecto : null; break; }
        const n = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(n)) return { datos, error: `«${c.etiqueta}» debe ser un número.` };
        datos[c.clave] = n;
        break;
      }
      case 'dinero': {
        if (vacio) { datos[c.clave] = typeof c.defecto === 'number' ? c.defecto : null; break; }
        const n = Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
        if (!Number.isFinite(n) || n < 0) return { datos, error: `«${c.etiqueta}» debe ser un importe en euros.` };
        datos[c.clave] = Math.round(n * 100);
        break;
      }
      case 'fechahora': datos[c.clave] = vacio ? null : madridAIso(String(v)); break;
      default:
        if (c.cifras && !vacio && !new RegExp(`^\\d{${c.cifras}}$`).test(String(v))) return { datos, error: `«${c.etiqueta}» tiene que tener ${c.cifras} cifras.` };
        datos[c.clave] = vacio ? (c.defecto === '' ? '' : null) : v;
    }
  }
  return { datos };
}
