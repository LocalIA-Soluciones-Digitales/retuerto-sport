import 'server-only';
import { getClubData } from '../club';
import { crestFor } from '../crests';
import { categoryById } from '../fvf/teams';
import { matchUrl } from '../match-detail';
import type { FormResult, Match } from '../models';
import { isManualPosition, positionOf } from '../positions';
import { byDate, isUpcoming } from '../schedule';
import { goalsOf, resultFor, teamStats } from '../stats';
import { enMadrid } from './calendario';

// Datos reales de la federación (los mismos que la web pública) para el panel.
// Se enlazan con los equipos de la gestión por su identificador web (slug).

export interface PartidoFicha {
  id: string; url: string; rival: string; escudo: string | null; casa: boolean; campo: string;
  fecha: string | null; sinHora: boolean; jornada: number;
  marcador: string | null; resultado: FormResult | null;
}
export interface JugadorFicha { id: string; nombre: string; dorsal: number | null; puesto: string | null; partidos: number; titular: number; minutos: number; goles: number }
export interface FichaFederacion {
  competicion: string; puesto: number | null; equipos: number; puntos: number | null;
  jugados: number; ganados: number; empatados: number; perdidos: number; gf: number; gc: number;
  racha: FormResult[]; ultimo: PartidoFicha | null; proximos: PartidoFicha[]; plantilla: JugadorFicha[];
}

const rivalDe = (m: Match) => m.clubSide === 'home' ? m.away : m.home;
const ficha = (m: Match): PartidoFicha => {
  const g = goalsOf(m);
  return {
    id: m.id, url: matchUrl(m), rival: rivalDe(m), escudo: crestFor(rivalDe(m)), casa: m.clubSide === 'home', campo: m.venue,
    fecha: m.date, sinHora: Boolean(m.timeTbd), jornada: m.round,
    marcador: m.score ? `${g.own}-${g.rival}` : null, resultado: resultFor(m),
  };
};

/** Ficha deportiva de cada equipo, por identificador web. */
export async function fichasFederacion(): Promise<{ fichas: Record<string, FichaFederacion>; actualizado: string | null }> {
  const data = await getClubData();
  // Sin datos sincronizados la web usa unos de demostración: en el panel no se enseñan como reales.
  if (data.sync.source !== 'fvf') return { fichas: {}, actualizado: null };
  const fichas: Record<string, FichaFederacion> = {};
  for (const t of data.teams) {
    const partidos = data.matches.filter(m => m.teamId === t.id);
    const s = teamStats(partidos);
    const comp = data.competitions.find(c => c.id === t.competitionId);
    const tabla = data.tables.find(x => x.competitionId === t.competitionId);
    const fila = tabla?.rows.find(r => r.teamId === t.id);
    const jugadores = t.playerStats ? data.players.filter(p => p.teamId === t.id) : [];
    const jugadosOrden = partidos.filter(m => m.score).sort(byDate);
    fichas[t.id] = {
      competicion: [comp?.name, comp?.groupName].filter(Boolean).join(' · '),
      puesto: fila?.position ?? null, equipos: tabla?.rows.length ?? 0, puntos: fila?.points ?? (s.played ? s.points : null),
      jugados: fila?.played ?? s.played, ganados: fila?.won ?? s.won, empatados: fila?.drawn ?? s.drawn, perdidos: fila?.lost ?? s.lost,
      gf: fila?.for ?? s.goalsFor, gc: fila?.against ?? s.goalsAgainst, racha: s.form,
      ultimo: jugadosOrden.length ? ficha(jugadosOrden[jugadosOrden.length - 1]!) : null,
      proximos: partidos.filter(m => isUpcoming(m)).sort(byDate).slice(0, 4).map(ficha),
      plantilla: jugadores.map(p => ({ id: p.playerId, nombre: p.name, dorsal: p.number ?? null, 
        // Solo el puesto indicado por el club: el acta no lo trae y deducirlo del dorsal sería inventarlo.
        puesto: isManualPosition(p.playerId) ? positionOf(p.playerId) ?? null : null, partidos: p.starts + p.subIn, titular: p.starts, minutos: p.minutes, goles: p.goals }))
        .sort((a, b) => b.minutos - a.minutos || a.nombre.localeCompare(b.nombre, 'es')),
    };
  }
  return { fichas, actualizado: data.sync.updatedAt };
}

/** Partido en casa para el calendario de instalaciones. */
export interface PartidoCasa {
  id: string; url: string; slug: string; equipo: string; rival: string; escudo: string | null; campo: string;
  dia: string; /** Minuto del día; null si la federación aún no ha puesto la hora. */ desde: number | null;
  /** Ocupación aproximada del campo: tiempo de juego más descanso. */ minutos: number;
  marcador: string | null;
}

export async function partidosEnCasa(): Promise<PartidoCasa[]> {
  const data = await getClubData();
  if (data.sync.source !== 'fvf') return [];
  const equipos = new Map(data.teams.map(t => [t.id, t]));
  return data.matches.flatMap(m => {
    const t = equipos.get(m.teamId);
    if (!t || !m.date || m.clubSide !== 'home' || m.status === 'postponed') return [];
    const { dia, min } = enMadrid(m.date);
    return [{
      id: m.id, url: matchUrl(m), slug: t.id, equipo: t.name, rival: rivalDe(m), escudo: crestFor(rivalDe(m)), campo: m.venue,
      dia, desde: m.timeTbd ? null : min, minutos: categoryById(t.categoryId).matchMinutes + 15,
      marcador: m.score ? `${m.score.home}-${m.score.away}` : null,
    }];
  });
}
