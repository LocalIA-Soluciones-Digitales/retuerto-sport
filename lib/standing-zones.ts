/** Zonas de la clasificación según las bases oficiales de cada temporada.
 * No se infieren del tamaño de la tabla: las plazas cambian por categoría y curso.
 */
export type StandingZone = 'promotion' | 'playoff' | 'conditional' | 'relegation';
export const zoneLabels: Record<StandingZone, string> = {
  promotion: 'Ascenso directo',
  playoff: 'Promoción de ascenso',
  conditional: 'Posible plaza por vacantes',
  relegation: 'Descenso',
};

export interface StandingZones {
  circular: number;
  source: string;
  promotion: number[];
  playoff: number[];
  conditional: number[];
  relegation: number[];
}

const source = (id: number) => `https://www.fvf-bff.eus/pnfg/NBdd_DesDocumento?cod_documento=${id}&cod_primaria=3001750&descargar=0`;
const publicSource = (id: number) => `https://www.fvf-bff.eus/pnfg/NBdd_ShwDocumento?cod_primaria=3001902&cod_documento=${id}`;
const rules: Record<string, StandingZones> = {
  // Circulares 13–16, apartado 4 (11/09/2026). Los puestos siguientes
  // de seniors pueden optar a vacantes, sin que se garantice una plaza.
  '24106729': { circular: 13, source: publicSource(2061925), promotion: [1, 2], playoff: [], conditional: [3], relegation: [16, 17, 18] },
  '24109531': { circular: 14, source: publicSource(2061928), promotion: [1, 2], playoff: [3], conditional: [4], relegation: [16, 17, 18] },
  '24153119': { circular: 15, source: publicSource(2061930), promotion: [1], playoff: [2], conditional: [], relegation: [16, 17, 18] },
  '24153433': { circular: 16, source: publicSource(2061931), promotion: [1, 2], playoff: [], conditional: [3], relegation: [16, 17, 18] },
  // 2026/27, circulares 17, 18 y 24. Los arrastres adicionales no son predecibles.
  '24187141': { circular: 17, source: source(2061927), promotion: [1], playoff: [2], conditional: [], relegation: [16, 17, 18] },
  '24187373': { circular: 18, source: source(2061929), promotion: [1, 2], playoff: [], conditional: [3], relegation: [16, 17, 18] },
  '24188571': { circular: 24, source: source(2062043), promotion: [1, 2, 3], playoff: [4], conditional: [], relegation: [14, 15, 16] },
};

export function standingZones(competitionId: string, seasonId?: string): StandingZones | undefined {
  return seasonId === '2026-27' ? rules[competitionId] : undefined;
}

export function zoneFor(position: number, zones?: StandingZones): StandingZone | undefined {
  if (!zones) return undefined;
  return (['promotion', 'playoff', 'conditional', 'relegation'] as const).find(zone => zones[zone].includes(position));
}
