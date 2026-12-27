import { rangoTemporada, temporadaValida } from '@/components/gestion/economia/temporadas';
import { opciones } from '@/lib/gestion/datos';
import { tieneRol } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { obtenerSesion } from '@/lib/gestion/sesion';

// Exporta los movimientos de una temporada en CSV para Excel en español:
// separador «;», coma decimal y BOM UTF-8 para que los acentos salgan bien.

interface Movimiento {
  fecha: string; tipo: 'ingreso' | 'gasto'; concepto: string; importe_centimos: number;
  categoria_id: string | null; cuenta_id: string | null; tercero: string | null; documento: string | null;
}

const celda = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Evita fórmulas al abrir en una hoja de cálculo (inyección CSV).
  const seguro = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s) ? `'${s}` : s;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};
const importe = (c: number) => (c / 100).toFixed(2).replace('.', ',');

export async function GET(req: Request) {
  const sesion = await obtenerSesion();
  if (!sesion) return new Response('Inicia sesión para exportar.', { status: 401 });
  if (!tieneRol(sesion.roles, ['tesoreria', 'presidencia'])) return new Response('No tienes permiso para exportar la contabilidad.', { status: 403 });

  const temporada = temporadaValida(new URL(req.url).searchParams.get('t') ?? undefined);
  const { desde, hasta } = rangoTemporada(temporada);
  const [{ data, error }, ops] = await Promise.all([
    rpc<Movimiento[]>('retuerto_admin_listar', { p_tabla: 'movimientos', p_filtros: { fecha__gte: desde, fecha__lte: hasta }, p_limite: 100000 }),
    opciones(['categorias_contables', 'cuentas']),
  ]);
  if (error) return new Response(mensajeError(error), { status: 500 });

  const nombre = (lista: { id: string; label: string }[] | undefined, id: string | null) => (id && lista?.find(o => o.id === id)?.label) || '';
  const filas = [...(data ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const lineas = [
    ['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Cuenta', 'Proveedor / pagador', 'Nº de factura', 'Importe (€)'],
    ...filas.map(m => [
      m.fecha.slice(0, 10).split('-').reverse().join('/'), m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto', m.concepto,
      nombre(ops.categorias_contables, m.categoria_id), nombre(ops.cuentas, m.cuenta_id), m.tercero, m.documento,
      importe(m.tipo === 'gasto' ? -m.importe_centimos : m.importe_centimos),
    ]),
  ];
  const csv = '\uFEFF' + lineas.map(l => l.map(celda).join(';')).join('\r\n') + '\r\n';
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="movimientos-${temporada}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
