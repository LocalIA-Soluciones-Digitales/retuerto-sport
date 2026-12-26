import type { PlayerStat } from '../models';
import type { MatchSheet, SheetCard, SheetGoal, SheetPlayer, SheetSub } from './parsers';
import { key, personName, slugify } from './text';

/**
 * Resumen de un acta con solo los datos del Retuerto. Es lo que se guarda en
 * data/fvf/state.json: no se conservan alineaciones ni nombres de otros clubes.
 */
export interface ClubSheet {
  actaId: string;
  teamCode: string;
  players: (SheetPlayer & { starter: boolean })[];
  subs: SheetSub[];
  cards: SheetCard[];
  goals: SheetGoal[];
}

export function clubSheetFrom(sheet: MatchSheet, side: 'home' | 'away', teamCode: string): ClubSheet {
  const own = sheet[side];
  const names = new Set([...own.starters, ...own.bench].map(player => key(player.name)));
  return {
    actaId: sheet.actaId,
    teamCode,
    players: [...own.starters.map(player => ({ ...player, starter: true })), ...own.bench.map(player => ({ ...player, starter: false }))],
    subs: own.subs,
    // Solo tarjetas a jugadores (no al cuerpo técnico).
    cards: own.cards.filter(card => names.has(key(card.name))),
    // Goles marcados por jugadores del Retuerto (incluidos los goles en propia puerta).
    goals: sheet.goals.filter(goal => names.has(key(goal.name))),
  };
}

/** Agrega estadísticas por jugador a partir de las actas de un equipo. */
export function aggregatePlayers(teamId: string, sheets: ClubSheet[], matchMinutes: number): PlayerStat[] {
  const stats = new Map<string, PlayerStat>();
  for (const sheet of sheets) {
    const idByName = new Map<string, string>();
    for (const player of sheet.players) {
      const playerId = player.id ?? slugify(player.name);
      idByName.set(key(player.name), playerId);
      const stat = stats.get(playerId) ?? {
        teamId, playerId, name: personName(player.name),
        called: 0, starts: 0, subIn: 0, minutes: 0, goals: 0, penaltyGoals: 0, ownGoals: 0, yellow: 0, red: 0,
      };
      stat.called += 1;
      if (player.starter) stat.starts += 1;
      stats.set(playerId, stat);
    }
    const statFor = (name: string) => {
      const id = idByName.get(key(name));
      return id ? stats.get(id) : undefined;
    };

    // Minutos: titulares hasta su cambio o expulsión; suplentes desde su entrada.
    const entered = new Map<string, number>();
    const left = new Map<string, number>();
    for (const sub of sheet.subs) {
      const minute = sub.minute ?? Math.round(matchMinutes * 0.75);
      entered.set(key(sub.inName), minute);
      left.set(key(sub.outName), minute);
      const stat = statFor(sub.inName);
      if (stat) stat.subIn += 1;
    }
    for (const card of sheet.cards) {
      if (card.color !== 'yellow' && card.minute !== null) left.set(key(card.name), Math.min(left.get(key(card.name)) ?? matchMinutes, card.minute));
    }
    for (const player of sheet.players) {
      const k = key(player.name);
      const start = player.starter ? 0 : entered.get(k);
      if (start === undefined) continue;
      const end = Math.min(left.get(k) ?? matchMinutes, matchMinutes);
      const stat = statFor(player.name);
      if (stat) stat.minutes += Math.max(0, end - start);
    }

    for (const goal of sheet.goals) {
      const stat = statFor(goal.name);
      if (!stat) continue;
      if (goal.type === 'own') stat.ownGoals += 1;
      else {
        stat.goals += 1;
        if (goal.type === 'penalty') stat.penaltyGoals += 1;
      }
    }
    for (const card of sheet.cards) {
      const stat = statFor(card.name);
      if (!stat) continue;
      if (card.color === 'yellow') stat.yellow += 1;
      else if (card.color === 'second-yellow') { stat.yellow += 1; stat.red += 1; }
      else stat.red += 1;
    }
  }
  return [...stats.values()].sort((a, b) => b.minutes - a.minutes || b.called - a.called || a.name.localeCompare(b.name));
}
