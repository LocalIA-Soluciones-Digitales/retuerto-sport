// De lo leído en el documento al apunte de contabilidad, y memoria de proveedores sacada de los
// gastos ya guardados: no hace falta ninguna tabla nueva. Puro, para poder probarlo.
import { cifValido, normalizarGasto, type GastoLeido, type ProveedorMemoria } from './ocr';

/** El club sale como cliente en todos los documentos: nunca es el proveedor. Falta su CIF. */
export const CLUB: { nombres: string[]; cif: string | null } = {
  nombres: ['SD Retuerto Sport', 'Retuerto Sport', 'Sociedad Deportiva Retuerto', 'Retuerto KE', 'SD Retuerto'],
  cif: null,
};

interface Gasto {
  id: string; fecha: string; tipo: string; importe_centimos: number; categoria_id: string | null;
  tercero: string | null; documento: string | null; notas?: string | null;
}

// Por orden: la primera que encaja. La clave es la de retuerto.categorias_contables.
const CATEGORIAS: [string, RegExp][] = [
  ['loteria_compra', /\bloteria/],
  ['arbitrajes', /arbitr/],
  ['federacion', /federaci|mutualidad|licencias? federativ/],
  ['seguros', /\bseguros?\b|asegurad|mapfre|allianz/],
  ['fisio_gasto', /farmaci|botiquin|vendaje|esparadrapo|sanitari|ortoped/],
  ['equipaciones', /equipacion|camiseta|chandal|sudadera|serigraf|bordado|\bmedias\b/],
  ['material', /balon|\bconos?\b|\bpetos?\b|porteria|material deportivo|decathlon/],
  ['desplazamientos', /autobus|autocar|\btaxi|gasolin|gasoleo|peaje|parking|aparcamiento/],
  ['instalaciones', /iberdrola|endesa|naturgy|electric|consorcio de aguas|fontaner|limpieza|ferreter|mantenimiento|reparacion|cesped/],
  ['eventos_gasto', /trofeo|medalla|carpa|sonido|catering|campus/],
  ['gestoria', /gestoria|asesor|notari|\bbanco\b|comision/],
];

export function claveCategoria(leido: GastoLeido): string | null {
  for (const texto of [leido.proveedor ?? '', leido.lineas.map(l => l.texto).join(' ')]) {
    const t = normalizarGasto(texto);
    const c = CATEGORIAS.find(([, re]) => re.test(t));
    if (c) return c[0];
  }
  return null;
}

const cifDeNotas = (notas?: string | null) => notas?.match(/\bCIF:\s*([A-Z0-9]{9})\b/)?.[1] ?? null;

/** Un proveedor por nombre, con la categoría y el CIF del último gasto en que se apuntaron. */
export function memoriaProveedores(apuntes: readonly Gasto[]): ProveedorMemoria[] {
  const m = new Map<string, ProveedorMemoria>();
  for (const a of apuntes.filter(x => x.tipo === 'gasto' && x.tercero?.trim()).sort((x, y) => y.fecha.localeCompare(x.fecha))) {
    const nombre = a.tercero!.trim(), id = normalizarGasto(nombre), ya = m.get(id);
    if (!ya) m.set(id, { id, nombre, cif: cifDeNotas(a.notas), pistas: [], categoria: a.categoria_id });
    else { ya.cif ??= cifDeNotas(a.notas); ya.categoria ??= a.categoria_id; }
  }
  // Un CIF en varios proveedores es el del propio club, leído por error: no identifica a nadie.
  const veces = new Map<string, number>();
  for (const p of m.values()) if (p.cif) veces.set(p.cif, (veces.get(p.cif) ?? 0) + 1);
  return [...m.values()].map(p => (p.cif && veces.get(p.cif)! > 1 ? { ...p, cif: null } : p));
}

const TIPO = { albaran: 'Albarán', factura: 'Factura', ticket: 'Ticket', otro: 'Documento' } as const;
const eur = (n: number) => `${n.toFixed(2).replace('.', ',')} €`;
const compacto = (t: string | null) => (t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Un gasto ya apuntado que parece el mismo documento. */
export function repetido(leido: GastoLeido, apuntes: readonly Gasto[]): Gasto | null {
  const importe = Math.round(Math.abs(leido.total ?? 0) * 100), numero = compacto(leido.numero);
  if (!importe) return null;
  return apuntes.find(a => a.tipo === 'gasto' && a.importe_centimos === importe
    && (numero && a.documento ? compacto(a.documento) === numero : a.fecha === leido.fecha)) ?? null;
}

export interface Borrador { fijos: Record<string, unknown>; avisos: string[] }

/** Lo leído, listo para rellenar el formulario, y lo que hay que mirar. Null si no se ha entendido nada. */
export function aApunte(leido: GastoLeido, apuntes: readonly Gasto[], categorias: readonly { id: string; clave: string | null; tipo: string }[]): Borrador | null {
  if (leido.total === null && !leido.fecha && !leido.numero) return null;
  const abono = (leido.total ?? 0) < 0;
  const clave = claveCategoria(leido);
  const categoria = leido.categoria ?? categorias.find(c => c.tipo === 'gasto' && c.clave === clave)?.id ?? null;
  const unica = leido.lineas.length === 1 ? leido.lineas[0]!.texto.trim() : '';
  const notas = [
    leido.cif && `CIF: ${leido.cif}`,
    ...leido.iva.map(i => `IVA ${i.tipo} %: base ${eur(i.base)}, cuota ${eur(i.cuota)}`),
    ...leido.lineas.map(l => `- ${l.cantidad !== null ? `${String(l.cantidad).replace('.', ',')} × ` : ''}${l.texto || 'Línea sin leer'}${l.importe !== null ? `: ${eur(l.importe)}` : ''}`),
  ].filter(Boolean).join('\n').slice(0, 1500);

  const faltan = [!leido.total && 'el importe', !leido.fecha && 'la fecha', !leido.proveedor && 'el proveedor', !leido.numero && 'el número', !categoria && 'la categoría'].filter(Boolean);
  const igual = repetido(leido, apuntes);
  const avisos = [
    faltan.length && `No se ha podido sacar: ${faltan.join(', ')}.`,
    igual && `Ojo: parece que ya está apuntado (${igual.tercero ?? 'sin proveedor'}, ${igual.fecha.split('-').reverse().join('/')}, ${eur(igual.importe_centimos / 100)}).`,
    abono && 'Es un abono (importe en negativo): se propone como ingreso.',
    leido.cif && !cifValido(leido.cif) && 'El CIF no se ha leído bien: corrígelo en las notas.',
  ].filter((x): x is string => !!x);

  return {
    avisos,
    fijos: {
      ...(leido.fecha ? { fecha: leido.fecha } : {}),
      tipo: abono ? 'ingreso' : 'gasto',
      concepto: unica || (leido.proveedor ? `${TIPO[leido.tipo]} de ${leido.proveedor}` : TIPO[leido.tipo]),
      ...(leido.total ? { importe_centimos: Math.round(Math.abs(leido.total) * 100) } : {}),
      categoria_id: abono ? null : categoria,
      tercero: leido.proveedor, documento: leido.numero, notas: notas || null,
    },
  };
}
