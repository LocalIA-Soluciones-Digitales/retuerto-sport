// Previsión de cierre de temporada (julio–junio) a partir de lo apuntado y del presupuesto.
import type { Mes } from './graficos';

export interface Prevision {
  /** Meses con datos reales (hasta el mes actual incluido). */
  reales: number;
  /** Meses que faltan hasta junio. */
  restantes: number;
  ritmoIngresos: number;
  ritmoGastos: number;
  ingresosCierre: number;
  gastosCierre: number;
  resultadoCierre: number;
  /** De dónde sale la previsión de cada serie. */
  metodoIngresos: 'presupuesto' | 'ritmo' | 'cerrada';
  metodoGastos: 'presupuesto' | 'ritmo' | 'cerrada';
  /** Serie completa: reales + meses previstos (marcados). */
  meses: Mes[];
}

/**
 * Lo que falta de cada serie se reparte a partes iguales entre los meses restantes:
 * lo pendiente del presupuesto si lo hay y aún no se ha alcanzado; si no, el ritmo medio de los meses ya cerrados.
 */
export function prever(meses: Mes[], mesActual: string, presIngresos: number, presGastos: number): Prevision {
  const reales = meses.filter(m => m.mes <= mesActual);
  const futuros = meses.filter(m => m.mes > mesActual);
  const ingresos = reales.reduce((s, m) => s + m.ingresos, 0);
  const gastos = reales.reduce((s, m) => s + m.gastos, 0);
  // Ritmo: meses cerrados (sin el actual, que va a medias); si solo hay el actual, ese.
  const cerrados = reales.length > 1 ? reales.slice(0, -1) : reales;
  const ritmoIngresos = cerrados.length ? Math.round(cerrados.reduce((s, m) => s + m.ingresos, 0) / cerrados.length) : 0;
  const ritmoGastos = cerrados.length ? Math.round(cerrados.reduce((s, m) => s + m.gastos, 0) / cerrados.length) : 0;
  const n = futuros.length;
  const falta = (real: number, pres: number, ritmo: number) => {
    if (!n) return { porMes: 0, metodo: 'cerrada' as const };
    if (pres > real) return { porMes: Math.round((pres - real) / n), metodo: 'presupuesto' as const };
    return { porMes: ritmo, metodo: 'ritmo' as const };
  };
  const fi = falta(ingresos, presIngresos, ritmoIngresos);
  const fg = falta(gastos, presGastos, ritmoGastos);
  const ingresosCierre = ingresos + fi.porMes * n;
  const gastosCierre = gastos + fg.porMes * n;
  return {
    reales: reales.length, restantes: n, ritmoIngresos, ritmoGastos,
    ingresosCierre, gastosCierre, resultadoCierre: ingresosCierre - gastosCierre,
    metodoIngresos: fi.metodo, metodoGastos: fg.metodo,
    meses: [...reales, ...futuros.map(m => ({ mes: m.mes, ingresos: fi.porMes, gastos: fg.porMes, previsto: true }))],
  };
}
