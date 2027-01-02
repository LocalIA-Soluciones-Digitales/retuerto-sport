// De las hojas leídas (fotos y páginas de PDF) a los documentos: cuáles son del mismo albarán, cuáles
// de otro, qué fotos están repetidas y si en una foto hay más de un albarán. Puro, para poder probarlo.
import { leerGasto, normalizarGasto, type GastoLeido, type OcrCaja, type OpcionesLectura } from './ocr';

export interface Hoja {
  id: string;
  /** Posición del archivo entre los elegidos: las páginas de un mismo PDF la comparten. */
  archivo: number;
  nombre: string;
  pagina: number;
  cajas: OcrCaja[];
  alto: number;
  /** Trozo de una foto con varios albaranes (1, 2…). */
  parte?: number;
}
export interface Documento { id: string; hojas: Hoja[]; /** Otras fotos del mismo papel: no se usan. */ copias: Hoja[]; leido: GastoLeido }

const compacto = (t: string | null) => (t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Las hojas de un documento, leídas seguidas como si fueran una. */
export function leerHojas(hojas: readonly Hoja[], opciones: OpcionesLectura): GastoLeido {
  let dy = 0;
  return leerGasto(hojas.flatMap(h => { const y = dy; dy += h.alto; return h.cajas.map(c => ({ ...c, y: c.y + y })); }), opciones);
}

/** «Pág. 2/3», «Hoja 1 de 2», o la casilla «PÁGINA» con «2/3» debajo o al lado. */
export function numeroDePagina(cajas: readonly OcrCaja[]): { n: number; de: number } | null {
  const vale = (a: string, b: string) => { const n = Number(a), de = Number(b); return n >= 1 && n <= de && de <= 30 ? { n, de } : null; };
  for (const c of cajas) {
    const m = c.text.match(/\b(?:p[aá]g(?:ina)?|hoja)\b\.?\s*:?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})(?![\d/])/i);
    const p = m && vale(m[1]!, m[2]!);
    if (p) return p;
  }
  for (const t of cajas.filter(c => /^(p[aá]g(ina)?|hoja)\.?\s*:?$/i.test(c.text.trim()))) {
    for (const c of cajas) {
      const m = c.text.trim().match(/^(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})$/i);
      const cerca = c.y >= t.y - t.height && c.y <= t.y + t.height * 4 && Math.abs(c.x + c.width / 2 - t.x - t.width / 2) < t.width + t.height * 5;
      const p = m && cerca && vale(m[1]!, m[2]!);
      if (p) return p;
    }
  }
  return null;
}

/** Dos lecturas que no pueden ser del mismo proveedor. */
function otroProveedor(a: GastoLeido, b: GastoLeido): boolean {
  if (a.cif && b.cif) return a.cif !== b.cif && !casiIgual(a.cif, b.cif);
  if (!a.proveedor || !b.proveedor) return false;
  const [x, y] = [compacto(normalizarGasto(a.proveedor)), compacto(normalizarGasto(b.proveedor))];
  return !x.includes(y) && !y.includes(x);
}
const casiIgual = (a: string, b: string) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length <= 1;
const ilegible = (g: GastoLeido) => g.total === null && !g.fecha && !g.numero;

type Relacion = 'otro' | 'sigue' | 'copia';
interface Leida { hoja: Hoja; leido: GastoLeido; pag: ReturnType<typeof numeroDePagina> }
interface Abierto { hojas: Leida[]; copias: Hoja[] }

/** Qué es una hoja respecto a un documento ya abierto. `seguida`: viene justo detrás de su última hoja. */
function relacion(doc: Leida[], h: Leida, seguida: boolean): Relacion {
  const primera = doc[0]!, ultima = doc.at(-1)!, a = h.leido, mismoPdf = primera.hoja.archivo === h.hoja.archivo && !h.hoja.parte;
  const numero = compacto(a.numero), suyo = compacto(doc.find(x => x.leido.numero)?.leido.numero ?? null);
  const total = doc.findLast(x => x.leido.total !== null)?.leido.total ?? null;
  const distinto = doc.some(x => otroProveedor(x.leido, a));
  const paginaSiguiente = !!h.pag && h.pag.n > 1 && (ultima.pag ? ultima.pag.de === h.pag.de && ultima.pag.n === h.pag.n - 1 : false);

  if (numero && numero === suyo) {
    // El mismo número en dos proveedores es casualidad («2026/12»).
    if (distinto && !paginaSiguiente) return 'otro';
    if (h.pag && doc.every(x => x.pag && x.pag.n !== h.pag!.n)) return 'sigue';
    if (!mismoPdf && a.total !== null && a.total === total) return 'copia';
    // Otra foto de la misma página, aunque en una no se lea el total.
    if (!mismoPdf && h.pag && doc.some(x => x.pag?.n === h.pag!.n)) return 'copia';
    // Mismo número con otra fecha y otro total: tickets de los que empiezan la cuenta cada día.
    return a.total !== null && total !== null && a.fecha && primera.leido.fecha && a.fecha !== primera.leido.fecha ? 'otro' : 'sigue';
  }
  // La misma foto elegida dos veces, sin número legible.
  if (!numero && !suyo && !mismoPdf && a.total !== null && a.total === total && a.fecha && a.fecha === primera.leido.fecha && !distinto
    && a.texto.length > 3 && parecidos(a.texto, primera.leido.texto)) return 'copia';
  if (!seguida) return 'otro';
  if (h.pag?.n === 1) return 'otro';
  if (paginaSiguiente && !distinto && !(numero && suyo && a.cif)) return 'sigue';
  if (mismoPdf) {
    // Detrás de la primera página: condiciones generales, o más líneas sin la cabecera repetida.
    if (!numero) return distinto && a.cif && a.total !== null && a.fecha ? 'otro' : total !== null && a.total !== null && a.fecha && a.fecha !== primera.leido.fecha ? 'otro' : 'sigue';
    // Con otro número, es otro si trae su cabecera; si no, es el de un albarán dentro de una factura.
    return a.cif || (a.fecha && a.total !== null) ? 'otro' : 'sigue';
  }
  // En fotos sueltas, solo si a la anterior le falta el final y esta no trae principio.
  return !numero && !a.fecha && !distinto && !ilegible(a) && a.total !== null && ultima.leido.total === null ? 'sigue' : 'otro';
}

function parecidos(a: readonly string[], b: readonly string[]): boolean {
  const s = new Set(b.map(t => compacto(t))), l = a.map(t => compacto(t)).filter(t => t.length > 3);
  return l.filter(t => s.has(t)).length >= l.length * 0.5;
}

/** Cortes posibles de una foto: las franjas sin texto más anchas, de lado a lado. */
function cortes(cajas: readonly OcrCaja[], eje: 'x' | 'y'): number[] {
  const tramos = cajas.map(c => eje === 'x' ? [c.x, c.x + c.width] : [c.y, c.y + c.height]).sort((a, b) => a[0]! - b[0]!);
  const huecos: { en: number; ancho: number }[] = [];
  let fin = tramos[0]?.[1] ?? 0;
  for (const [a, b] of tramos) {
    if (a! > fin) huecos.push({ en: (a! + fin) / 2, ancho: a! - fin });
    fin = Math.max(fin, b!);
  }
  return huecos.sort((a, b) => b.ancho - a.ancho).slice(0, 5).map(h => h.en);
}

/** Dos albaranes en la misma foto, al lado o uno encima del otro: solo se parte si cada trozo se entiende por sí mismo. */
export function partirFoto(hoja: Hoja, opciones: OpcionesLectura): Hoja[] {
  const entero = (g: GastoLeido) => !!g.numero && !!g.fecha && g.total !== null;
  const probar = (cajas: OcrCaja[], hondo: number): OcrCaja[][] => {
    if (hondo > 2 || cajas.length < 12) return [cajas];
    for (const eje of ['x', 'y'] as const) for (const en of cortes(cajas, eje)) {
      const a = cajas.filter(c => (eje === 'x' ? c.x + c.width / 2 : c.y + c.height / 2) < en), b = cajas.filter(c => !a.includes(c));
      if (a.length < 6 || b.length < 6) continue;
      const ga = leerGasto(a, opciones), gb = leerGasto(b, opciones);
      if (!entero(ga) || !entero(gb) || compacto(ga.numero) === compacto(gb.numero)) continue;
      // Uno encima de otro se parece a una factura con el detalle de sus albaranes: cada uno tiene que traer su título y su proveedor.
      if (eje === 'y' && !(titulo(ga) && titulo(gb) && (gb.cif || (gb.proveedor && ga.proveedor && !otroProveedor(ga, gb))))) continue;
      return [...probar(a, hondo + 1), ...probar(b, hondo + 1)];
    }
    return [cajas];
  };
  const trozos = probar(hoja.cajas, 0);
  return trozos.length < 2 ? [hoja] : trozos.map((cajas, i) => ({ ...hoja, id: `${hoja.id}-${i + 1}`, cajas, parte: i + 1 }));
}
const titulo = (g: GastoLeido) => g.texto.some(t => /albar[aá]n|factura|ticket/i.test(t) && !/total|importe/i.test(t));

const documento = (hojas: Hoja[], copias: Hoja[], o: OpcionesLectura): Documento => ({ id: hojas[0]!.id, hojas, copias, leido: leerHojas(hojas, o) });

/** Las hojas, en el orden en que se eligieron, repartidas en documentos. */
export function agrupar(hojas: readonly Hoja[], opciones: OpcionesLectura): Documento[] {
  const docs: Abierto[] = [];
  let ultimo: Abierto | null = null;
  for (const hoja of hojas) {
    const h: Leida = { hoja, leido: leerGasto(hoja.cajas, opciones), pag: numeroDePagina(hoja.cajas) };
    let encaja: [Abierto, Relacion] | null = null;
    const candidatos: Abierto[] = ultimo ? [ultimo, ...docs.filter(x => x !== ultimo)] : [];
    for (const d of candidatos) {
      const r = relacion(d.hojas, h, d === ultimo);
      if (r !== 'otro') { encaja = [d, r]; break; }
    }
    if (!encaja) { ultimo = { hojas: [h], copias: [] }; docs.push(ultimo); continue; }
    const [d, r] = encaja;
    if (r === 'copia') d.copias.push(hoja);
    else {
      d.hojas.push(h);
      // Las fotos pueden venir desordenadas: manda el número de página.
      if (d.hojas.every(x => x.pag)) d.hojas.sort((a, b) => a.pag!.n - b.pag!.n);
    }
    ultimo = d;
  }
  return docs.map(d => documento(d.hojas.map(x => x.hoja), d.copias, opciones));
}

/** Corrección a mano: dos documentos que eran uno. */
export const unir = (a: Documento, b: Documento, o: OpcionesLectura): Documento => documento([...a.hojas, ...b.hojas], [...a.copias, ...b.copias], o);
/** Corrección a mano: cada hoja (y cada foto tomada por repetida), por su cuenta. */
export const separar = (d: Documento, o: OpcionesLectura): Documento[] => [...d.hojas, ...d.copias].map(h => documento([h], [], o));
