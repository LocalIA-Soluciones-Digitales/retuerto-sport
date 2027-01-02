import type { LineupPlayer, MatchLineup, PlayerAppearance, PlayerStat, RivalLineup, RivalPlayer } from '../models';
import type { MatchSheet, SheetCard, SheetGoal, SheetPlayer, SheetSub } from './parsers';
import type { Position } from '../positions';
import { key, personName, slugify } from './text';

/**
 * Resumen de un acta con solo los datos del Retuerto. Es lo que se guarda en
 * data/fvf/state.json: no se conservan alineaciones ni nombres de otros clubes.
 */
/** Rival en el acta, solo con dorsales: nunca se guardan nombres de jugadores de otros clubes. */
export interface RivalSheet {
  players: { number?: number; starter: boolean; position?: Position }[];
  subs: { inNumber?: number; outNumber?: number; minute: number | null }[];
  cards: { number?: number; minute: number | null; color: SheetCard['color'] }[];
  goals: { number?: number; minute: number | null; type: SheetGoal['type'] }[];
}

export interface ClubSheet {
  actaId: string;
  teamCode: string;
  /** Falta en actas guardadas antes de que se leyera también al rival. */
  rival?: RivalSheet;
  players: (SheetPlayer & { starter: boolean })[];
  subs: SheetSub[];
  cards: SheetCard[];
  goals: SheetGoal[];
}

export function clubSheetFrom(sheet: MatchSheet, side: 'home' | 'away', teamCode: string): ClubSheet {
  const own = sheet[side];
  const other = sheet[side === 'home' ? 'away' : 'home'];
  const names = new Set([...own.starters, ...own.bench].map(player => key(player.name)));
  const rivalNumber = new Map([...other.starters, ...other.bench].map(player => [key(player.name), player.number]));
  const numberOf = (name: string) => rivalNumber.get(key(name));
  const rival: RivalSheet = {
    players: [...other.starters.map(player => ({ player, starter: true })), ...other.bench.map(player => ({ player, starter: false }))]
      .map(({ player, starter }) => ({ number: player.number, starter, ...(player.position ? { position: player.position } : {}) })),
    subs: other.subs.map(sub => ({ inNumber: numberOf(sub.inName), outNumber: numberOf(sub.outName), minute: sub.minute })),
    cards: other.cards.filter(card => rivalNumber.has(key(card.name))).map(card => ({ number: numberOf(card.name), minute: card.minute, color: card.color })),
    // Goles que no son de jugadores del Retuerto (incluidos los del rival en propia puerta).
    goals: sheet.goals.filter(goal => !names.has(key(goal.name))).map(goal => ({ number: numberOf(goal.name), minute: goal.minute, type: goal.type })),
  };
  return {
    actaId: sheet.actaId,
    teamCode,
    players: [...own.starters.map(player => ({ ...player, starter: true })), ...own.bench.map(player => ({ ...player, starter: false }))],
    subs: own.subs,
    // Solo tarjetas a jugadores (no al cuerpo técnico).
    cards: own.cards.filter(card => names.has(key(card.name))),
    // Goles marcados por jugadores del Retuerto (incluidos los goles en propia puerta).
    goals: sheet.goals.filter(goal => names.has(key(goal.name))),
    // Siempre presente (aunque vacío) para no volver a pedir el acta en cada sincronización.
    rival,
  };
}

/** Agrega estadísticas por jugador a partir de las actas de un equipo. */
export function aggregatePlayers(teamId: string, sheets: ClubSheet[], matchMinutes: number): PlayerStat[] {
  const stats = new Map<string, PlayerStat>();
  const numbers = new Map<string, number[]>();
  for (const sheet of sheets) {
    const idByName = new Map<string, string>();
    for (const player of sheet.players) {
      const playerId = player.id ?? slugify(player.name);
      idByName.set(key(player.name), playerId);
      const stat = stats.get(playerId) ?? {
        teamId, playerId, name: personName(player.name),
        called: 0, starts: 0, subIn: 0, minutes: 0, goals: 0, penaltyGoals: 0, ownGoals: 0, yellow: 0, red: 0, appearances: [],
      };
      stat.called += 1;
      if (player.starter) stat.starts += 1;
      stat.appearances.push({ matchId: sheet.actaId, started: player.starter, minutes: 0, goals: 0, goalMinutes: [], yellow: 0, red: 0 });
      if (player.number !== undefined) (numbers.get(playerId) ?? numbers.set(playerId, []).get(playerId)!).push(player.number);
      stats.set(playerId, stat);
    }
    const statFor = (name: string) => {
      const id = idByName.get(key(name));
      return id ? stats.get(id) : undefined;
    };
    const appearanceFor = (name: string): PlayerAppearance | undefined => {
      const stat = statFor(name);
      return stat?.appearances[stat.appearances.length - 1];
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
      const minutes = Math.max(0, end - start);
      if (stat) stat.minutes += minutes;
      const appearance = appearanceFor(player.name);
      if (appearance) appearance.minutes = minutes;
    }

    for (const goal of sheet.goals) {
      const stat = statFor(goal.name);
      if (!stat) continue;
      if (goal.type === 'own') stat.ownGoals += 1;
      else {
        stat.goals += 1;
        if (goal.type === 'penalty') stat.penaltyGoals += 1;
        const appearance = appearanceFor(goal.name);
        if (appearance) { appearance.goals += 1; if (goal.minute !== null) appearance.goalMinutes.push(goal.minute); }
      }
    }
    for (const card of sheet.cards) {
      const stat = statFor(card.name);
      if (!stat) continue;
      const appearance = appearanceFor(card.name);
      const yellow = card.color === 'red' ? 0 : 1;
      const red = card.color === 'yellow' ? 0 : 1;
      stat.yellow += yellow; stat.red += red;
      if (appearance) { appearance.yellow += yellow; appearance.red += red; }
    }
  }
  for (const [playerId, list] of numbers) {
    const counts = new Map<number, number>();
    for (const n of list) counts.set(n, (counts.get(n) ?? 0) + 1);
    const stat = stats.get(playerId);
    if (stat) stat.number = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }
  return [...stats.values()].sort((a, b) => b.minutes - a.minutes || b.called - a.called || a.name.localeCompare(b.name));
}

/** «RODRIGUEZ HERRERA, JULEN» → «Julen Rodriguez»; «LAS HERAS ESPANTOSO, JON» → «Jon Las Heras». */
export function shortName(raw: string): string {
  if (!raw.includes(',')) return personName(raw);
  const [surnames, given] = raw.split(',', 2);
  const first = personName(given).split(' ')[0];
  const words = personName(surnames).split(' ');
  const out: string[] = [];
  for (const word of words) {
    out.push(word);
    // Partículas y artículos van con el apellido siguiente: «de la Fuente», «Las Heras».
    if (!/^(de|del|la|las|los|y|da|dos|van|von)$/i.test(word)) break;
  }
  return [first, out.join(' ')].filter(Boolean).join(' ');
}

/** Acta de un partido lista para la ficha: quién jugó, cuándo entró o salió y qué hizo. */
export function lineupFrom(teamId: string, sheet: ClubSheet): MatchLineup {
  const idByName = new Map<string, string>();
  const players: LineupPlayer[] = sheet.players.map(player => {
    const playerId = player.id ?? slugify(player.name);
    idByName.set(key(player.name), playerId);
    return {
      playerId, name: personName(player.name), short: shortName(player.name),
      ...(player.number !== undefined ? { number: player.number } : {}),
      ...(player.position ? { position: player.position } : {}),
      starter: player.starter, goals: [], cards: [],
    };
  });
  const byId = new Map(players.map(player => [player.playerId, player]));
  const find = (name: string) => byId.get(idByName.get(key(name)) ?? '');
  const subs: MatchLineup['subs'] = [];
  for (const sub of sheet.subs) {
    const inPlayer = find(sub.inName);
    const outPlayer = find(sub.outName);
    if (!inPlayer || !outPlayer) continue;
    inPlayer.in = sub.minute;
    outPlayer.out = sub.minute;
    subs.push({ minute: sub.minute, inId: inPlayer.playerId, outId: outPlayer.playerId });
  }
  for (const card of sheet.cards) {
    const player = find(card.name);
    if (!player) continue;
    player.cards.push({ minute: card.minute, color: card.color });
    if (card.color !== 'yellow' && player.out === undefined) player.out = card.minute;
  }
  for (const goal of sheet.goals) find(goal.name)?.goals.push({ minute: goal.minute, type: goal.type });
  return { matchId: sheet.actaId, teamId, players, subs, ...(sheet.rival?.players.length ? { rival: rivalLineup(sheet.rival) } : {}) };
}

/** Rival listo para la ficha: dorsales, entradas, salidas, goles y tarjetas. */
function rivalLineup(rival: RivalSheet): RivalLineup {
  const players: RivalPlayer[] = rival.players.map(player => ({ ...(player.number !== undefined ? { number: player.number } : {}), ...(player.position ? { position: player.position } : {}), starter: player.starter, goals: [], cards: [] }));
  const find = (number?: number) => number === undefined ? undefined : players.find(player => player.number === number);
  for (const sub of rival.subs) {
    const inPlayer = find(sub.inNumber);
    const outPlayer = find(sub.outNumber);
    if (inPlayer) inPlayer.in = sub.minute;
    if (outPlayer) outPlayer.out = sub.minute;
  }
  for (const card of rival.cards) {
    const player = find(card.number);
    if (!player) continue;
    player.cards.push({ minute: card.minute, color: card.color });
    if (card.color !== 'yellow' && player.out === undefined) player.out = card.minute;
  }
  // Los goles en propia puerta del rival suben al marcador del Retuerto: se guardan aparte.
  const ownGoals: RivalLineup['ownGoals'] = [];
  for (const goal of rival.goals) {
    const player = find(goal.number);
    if (goal.type === 'own') ownGoals.push({ minute: goal.minute, ...(goal.number !== undefined ? { number: goal.number } : {}) });
    else if (player) player.goals.push({ minute: goal.minute, type: goal.type });
  }
  return { players, subs: rival.subs.map(sub => ({ minute: sub.minute, ...(sub.inNumber !== undefined ? { inNumber: sub.inNumber } : {}), ...(sub.outNumber !== undefined ? { outNumber: sub.outNumber } : {}) })), ownGoals };
}

/** Actas de los equipos con estadísticas, a partir del estado de la sincronización. */
export function lineupsFrom(teams: { id: string; playerStats: boolean; fvf?: { teamCode: string } }[], sheets: ClubSheet[]): MatchLineup[] {
  const teamByCode = new Map(teams.filter(team => team.playerStats && team.fvf).map(team => [team.fvf!.teamCode, team.id]));
  return sheets.flatMap(sheet => {
    const teamId = teamByCode.get(sheet.teamCode);
    return teamId ? [lineupFrom(teamId, sheet)] : [];
  });
}
