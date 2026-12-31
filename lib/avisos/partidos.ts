import type { Match, SportsData } from '../models';

export interface PartidoAviso {
  clave: string; partido_id: string; equipo: string; equipo_nombre: string; local: string; visitante: string; campo: string;
  fecha: string | null; sin_hora: boolean; estado: string; goles_local: number | null; goles_visitante: number | null;
}

const provisional = (v: string) => /por confirmar/i.test(v);

/**
 * Partidos que se comparan con lo último conocido para avisar de los cambios: los que faltan por
 * jugar y los recién jugados. La clave no usa el id, que cambia cuando la federación publica el acta.
 */
export function partidosParaAvisos(data: Pick<SportsData, 'matches' | 'teams' | 'sync'>, ahora = Date.now()): PartidoAviso[] {
  if (data.sync.source !== 'fvf') return [];
  const nombres = new Map(data.teams.map(t => [t.id, t.name]));
  const reciente = (m: Match) => !m.score || (m.date !== null && Date.parse(m.date) > ahora - 7 * 86_400_000);
  return data.matches.filter(m => nombres.has(m.teamId) && reciente(m)).map(m => ({
    clave: `${m.teamId}:${m.competitionId}:${m.round}`, partido_id: m.id, equipo: m.teamId, equipo_nombre: nombres.get(m.teamId)!,
    local: m.home, visitante: m.away, campo: provisional(m.venue) ? '' : m.venue,
    fecha: m.date, sin_hora: Boolean(m.timeTbd), estado: m.status,
    goles_local: m.score?.home ?? null, goles_visitante: m.score?.away ?? null,
  }));
}
