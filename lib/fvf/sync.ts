import type { Competition, LeagueResult, Match, MatchStatus, PlayerStat, Scorer, SportsData, Standing, Table, Team } from '../models';
import { FvfBudgetError, FvfThrottledError, type FvfClient } from './client';
import {
  parseClubTeams, parseMatchSheet, parseScorers, parseSelect, parseStandings, parseTeamPage, parseWeekMatches,
  type ClubTeam, type FvfOption, type ScorerRow, type StandingRow, type TeamPage, type WeekMatch,
} from './parsers';
import { aggregatePlayers, clubSheetFrom, lineupsFrom, type ClubSheet } from './players';
import { categories, categorize, categoryById, nameTeams } from './teams';
import { clean, fvfDate, key, madridIso, personName, teamTitle, titleCase } from './text';
import { MATCH_GRACE_MS } from '../schedule';
import { compareTeams } from '../team-order';

export interface FvfConfig {
  clubCode: string;
  clubNames: string[];
  season: { id: string; name: string; fvfCode: string; start: string; end: string };
  playerStatsCategories: string[];
  requestDelayMs: number;
  maxRequestsPerRun: number;
  teams: Record<string, { name?: string; slug?: string; competitionCode?: string; groupCode?: string; playerStats?: boolean; hidden?: boolean }>;
}

export interface TeamState extends ClubTeam {
  competition?: string;
  group?: string;
  competitionCode?: string;
  groupCode?: string;
}

export interface SyncState {
  seasonCode: string;
  teams: Record<string, TeamState>;
  /** Ventanas de 7 días ya cerradas y descargadas (clave: fecha de inicio aaaa-mm-dd). */
  windows: Record<string, string>;
  weekMatches: Record<string, WeekMatch>;
  teamPages: Record<string, TeamPage>;
  standings: Record<string, StandingRow[]>;
  scorers: Record<string, ScorerRow[]>;
  sheets: Record<string, ClubSheet>;
  /** Partidos de todos los equipos de los grupos del club (consulta de horarios por competición). */
  leagueMatches?: Record<string, WeekMatch & { groupCode: string }>;
  /** Semanas de cada competición ya consultadas (clave «competición|inicio de semana» → fecha de consulta). */
  leagueWeeks?: Record<string, string>;
  /** Última descarga de ficha y clasificación de cada equipo. */
  refreshed?: Record<string, string>;
  competitions?: FvfOption[];
  /** Última sincronización correcta (la federación respondió y su web se pudo leer). */
  updatedAt?: string;
  health?: SyncHealth;
}

/** Salud de la sincronización, para avisar si deja de funcionar. */
export interface SyncHealth {
  /** Última vez que la federación respondió y se pudo leer su web. */
  lastOk?: string;
  /** Ejecuciones seguidas que han fallado. */
  failures: number;
  lastError?: string;
}

/** Horas sin sincronizar bien a partir de las que se avisa. */
export const STALE_HOURS = 12;

/** Actualiza la salud tras una ejecución. Función pura para poder probarla. */
export function updateHealth(state: SyncState, ok: boolean, error: string | undefined, now: Date): SyncHealth {
  const previous = state.health ?? { failures: 0, lastOk: state.updatedAt };
  const health: SyncHealth = ok
    ? { lastOk: now.toISOString(), failures: 0 }
    : { lastOk: previous.lastOk, failures: previous.failures + 1, lastError: error ?? 'Error desconocido' };
  state.health = health;
  if (ok) state.updatedAt = now.toISOString();
  return health;
}

/** Horas desde la última sincronización correcta (Infinity si nunca ha ido bien). */
export function hoursSinceOk(health: SyncHealth | undefined, now: Date): number {
  return health?.lastOk ? (now.getTime() - Date.parse(health.lastOk)) / 3_600_000 : Infinity;
}

export const emptyState = (seasonCode: string): SyncState => ({
  seasonCode, teams: {}, windows: {}, weekMatches: {}, teamPages: {}, standings: {}, scorers: {}, sheets: {}, refreshed: {}, leagueMatches: {}, leagueWeeks: {},
});

/** Días tras los que se vuelve a descargar la ficha de un equipo aunque no haya jugado. */
const REFRESH_DAYS = 7;
// Peticiones que runSync guarda para la fase de resultados de liga en cada ejecución,
// para que las tablas completas de cada grupo se rellenen solas (una consulta por grupo/semana).
const LEAGUE_REQUEST_RESERVE = 6;

const P_JORNADA = 'cod_primaria=1000120';
const P_HORARIOS = 'cod_primaria=1000121';
const P_COMPETICIONES = 'cod_primaria=1000123';

const DAY = 86_400_000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const fromIsoDay = (value: string) => new Date(`${value}T12:00:00Z`);

/** Ventanas de 7 días (límite de la consulta de horarios) desde el inicio de temporada. */
export function seasonWindows(start: string, end: string): { start: string; end: string }[] {
  const windows = [];
  for (let t = fromIsoDay(start).getTime(); t <= fromIsoDay(end).getTime(); t += 7 * DAY) {
    windows.push({ start: isoDay(new Date(t)), end: isoDay(new Date(t + 6 * DAY)) });
  }
  return windows;
}

const isRest = (name: string) => /DESCANS|LIBRE|ATSEDEN/.test(key(name));

/** Pistas para equipos con el mismo nombre en varias competiciones. */
const prefixHints: Record<string, RegExp> = { HI: /^HONOR/, ITB: /TXIKI/, HJT: /\bHJ\b/ };

function candidateScore(team: TeamState, competition: string): number {
  const comp = key(competition);
  const prefix = key(team.prefix);
  if (prefixHints[prefix]?.test(comp)) return 3;
  if (new RegExp(`\\b${prefix.replace(/\s+/g, '\\s*')}\\b`).test(comp)) return 2;
  if (categorize(team.prefix) === categorize('', competition)) return 1;
  return 0;
}

export interface SyncContext {
  client: FvfClient;
  config: FvfConfig;
  state: SyncState;
  now: Date;
  log: (message: string) => void;
  warnings: string[];
  /** Fichas de equipo ya descargadas en esta ejecución (durante el descubrimiento). */
  freshPages?: Set<string>;
  /** La lista de equipos se ha leído bien: la federación responde y su formato no ha cambiado. */
  reachable?: boolean;
  failure?: string;
}

async function fetchTeams(ctx: SyncContext) {
  const { client, config, state } = ctx;
  const html = await client.get(`NFG_LstPartidos_Exe?${P_HORARIOS}&Sch_Clave_Acceso_Club=${config.clubCode}&Sch_Cod_Temporada=${config.season.fvfCode}`);
  const teams = parseClubTeams(html);
  if (!teams.length) {
    ctx.failure = html
      ? 'La federación responde pero no se encuentra la lista de equipos: puede que haya cambiado el formato de su web.'
      : 'La federación no ha respondido a la consulta de equipos.';
    ctx.warnings.push('No se pudo leer la lista de equipos del club; se usa la última conocida.');
    return;
  }
  ctx.reachable = true;
  for (const team of teams) state.teams[team.teamCode] = { ...state.teams[team.teamCode], ...team };
  ctx.log(`Equipos del club: ${teams.length}`);
}

async function fetchWindow(ctx: SyncContext, window: { start: string; end: string }) {
  const { client, config, state } = ctx;
  const from = fvfDate(fromIsoDay(window.start));
  const to = fvfDate(fromIsoDay(window.end));
  const html = await client.get(
    `NFG_LstPartidos?${P_HORARIOS}&Consulta=1&Sch_Cod_Temporada=${config.season.fvfCode}&Sch_Clave_Acceso_Club=${config.clubCode}&Club=${config.clubCode}` +
    `&Sch_Fecha_Desde=${from}&Sch_Fecha_Hasta=${to}&NPcd_PageLines=500`,
  );
  if (!html) return false;
  const rows = parseWeekMatches(html);
  for (const row of rows) state.weekMatches[row.actaId] = row;
  ctx.log(`  Semana ${from} → ${to}: ${rows.length} partidos`);
  return true;
}

async function syncWindows(ctx: SyncContext, mode: 'recent' | 'backfill') {
  const { config, state, now } = ctx;
  const windows = seasonWindows(config.season.start, config.season.end);
  const recentFrom = now.getTime() - 8 * DAY;
  const recentTo = now.getTime() + 15 * DAY;
  for (const window of windows) {
    const start = fromIsoDay(window.start).getTime();
    const end = fromIsoDay(window.end).getTime();
    const isRecent = end >= recentFrom && start <= recentTo;
    const isClosedPast = end < recentFrom;
    if (mode === 'recent' && !isRecent) continue;
    if (mode === 'backfill' && (!isClosedPast || state.windows[window.start])) continue;
    const ok = await fetchWindow(ctx, window);
    if (ok && isClosedPast) state.windows[window.start] = now.toISOString();
  }
}

async function discoverTeams(ctx: SyncContext) {
  const { client, config, state } = ctx;
  const pending = Object.values(state.teams).filter(team => !team.groupCode && !config.teams[team.teamCode]?.hidden);
  // Overrides manuales.
  for (const team of pending) {
    const override = config.teams[team.teamCode];
    if (override?.groupCode && override.competitionCode) {
      team.groupCode = override.groupCode;
      team.competitionCode = override.competitionCode;
    }
  }
  const unresolved = pending.filter(team => !team.groupCode);
  if (!unresolved.length) return;
  ctx.log(`Buscando competición y grupo de ${unresolved.length} equipos…`);

  // La página de jornadas fija la temporada en la sesión y trae las competiciones.
  const page = await client.get(`NFG_CmpJornada?${P_JORNADA}`);
  const competitions = parseSelect(page, 'competicion');
  if (competitions.length) state.competitions = competitions;
  const groupsCache = new Map<string, FvfOption[]>();

  const rows = Object.values(state.weekMatches);
  for (const team of unresolved) {
    const name = key(team.fvfName);
    const pairs = new Map<string, { competition: string; group: string }>();
    for (const row of rows) {
      if (key(row.home) === name || key(row.away) === name) pairs.set(`${key(row.competition)}|${key(row.group)}`, { competition: row.competition, group: row.group });
    }
    const candidates = [...pairs.values()].sort((a, b) => candidateScore(team, b.competition) - candidateScore(team, a.competition));
    let resolved = false;
    for (const candidate of candidates) {
      const competition = (state.competitions ?? []).find(option => key(option.name) === key(candidate.competition));
      if (!competition) continue;
      let groups = groupsCache.get(competition.code);
      if (!groups) {
        // La página de jornadas con la competición en la URL trae los grupos ya rellenos en el <select>.
        groups = parseSelect(await client.get(`NFG_CmpJornada?${P_JORNADA}&CodCompeticion=${competition.code}&CodTemporada=${config.season.fvfCode}`), 'grupo');
        groupsCache.set(competition.code, groups);
      }
      const group = groups.find(option => key(option.name) === key(candidate.group));
      if (!group) continue;
      const html = await client.get(`NFG_VisCompeticiones_Grupo?${P_COMPETICIONES}&codequipo=${team.teamCode}&codgrupo=${group.code}`, { expectContent: false });
      const parsed = html ? parseTeamPage(html) : null;
      if (parsed && parsed.fixtures.length && key(parsed.name) === name) {
        Object.assign(team, { competition: candidate.competition, group: candidate.group, competitionCode: competition.code, groupCode: group.code });
        state.teamPages[team.teamCode] = parsed;
        (ctx.freshPages ??= new Set()).add(team.teamCode);
        ctx.log(`  ✓ ${team.label} → ${candidate.competition}, ${candidate.group}`);
        resolved = true;
        break;
      }
    }
    if (!resolved) {
      ctx.warnings.push(`No se ha encontrado el grupo de «${team.label}» (código ${team.teamCode}). Puede no haber jugado todavía; si persiste, añade competitionCode y groupCode en config/fvf.json.`);
    }
  }
}

/**
 * Un equipo se refresca si nunca se ha descargado, si ha jugado desde la última
 * descarga (según la consulta semanal de horarios) o si han pasado REFRESH_DAYS días.
 */
function needsRefresh(state: SyncState, nowDate: Date, team: TeamState): boolean {
  const last = state.refreshed?.[team.teamCode];
  if (!last || !state.teamPages[team.teamCode] || !state.standings[team.groupCode ?? '']) return true;
  const lastTime = new Date(last).getTime();
  const now = nowDate.getTime();
  if (now - lastTime > REFRESH_DAYS * DAY) return true;
  const teams = Object.values(state.teams);
  return Object.values(state.weekMatches).some(row => {
    const when = madridIso(row.date, row.time);
    if (!when) return false;
    const played = new Date(when.iso).getTime() + 2 * 3600_000;
    return played > lastTime && played < now && teamForRow(row, teams)?.team.teamCode === team.teamCode;
  });
}

async function syncTeamData(ctx: SyncContext, statsTeams: Set<string>) {
  const { client, state, config } = ctx;
  state.refreshed ??= {};
  const doneGroups = new Set<string>();
  const due = Object.values(state.teams).filter(team => team.groupCode && !config.teams[team.teamCode]?.hidden && needsRefresh(state, ctx.now, team));
  ctx.log(due.length ? `Equipos por actualizar: ${due.length}` : 'Ningún equipo ha jugado desde la última actualización.');
  for (const team of due) {
    if (!ctx.freshPages?.has(team.teamCode)) {
      const page = await client.get(`NFG_VisCompeticiones_Grupo?${P_COMPETICIONES}&codequipo=${team.teamCode}&codgrupo=${team.groupCode}`);
      if (page) {
        const parsed = parseTeamPage(page);
        if (parsed.fixtures.length) state.teamPages[team.teamCode] = parsed;
        if (!team.competition) Object.assign(team, { competition: parsed.competition, group: parsed.group });
      }
    }
    if (!doneGroups.has(team.groupCode!)) {
      doneGroups.add(team.groupCode!);
      const standings = await client.get(`NFG_VisClasificacion?${P_JORNADA}&codcompeticion=${team.competitionCode}&codgrupo=${team.groupCode}`, { expectContent: false });
      const rows = standings ? parseStandings(standings) : [];
      if (rows.length) state.standings[team.groupCode!] = rows;
      if (statsTeams.has(team.teamCode)) {
        const scorers = await client.get(`NFG_CMP_Goleadores?${P_JORNADA}&codcompeticion=${team.competitionCode}&codtemporada=${config.season.fvfCode}&codgrupo=${team.groupCode}`, { expectContent: false });
        const parsed = scorers ? parseScorers(scorers) : [];
        if (parsed.length) {
          // Solo jugadores del Retuerto: de otros clubes no se guarda ningún dato personal.
          const clubKey = key(team.fvfName);
          state.scorers[team.groupCode!] = parsed.filter(row => key(row.club) === clubKey);
        }
      }
    }
    state.refreshed[team.teamCode] = ctx.now.toISOString();
    ctx.log(`  ${team.label}: calendario, clasificación${statsTeams.has(team.teamCode) ? ' y goleadores' : ''}`);
  }
}

/** Asocia una fila de horarios al equipo del club que la juega. */
function teamForRow(row: WeekMatch, teams: TeamState[]): { team: TeamState; side: 'home' | 'away' } | null {
  const sides = (team: TeamState) => key(row.home) === key(team.fvfName) ? 'home' : key(row.away) === key(team.fvfName) ? 'away' : null;
  const exact = teams.filter(team => team.competition && key(team.competition) === key(row.competition) && key(team.group ?? '') === key(row.group) && sides(team));
  let pool = exact.length ? exact : teams.filter(team => !team.competition && sides(team));
  if (pool.length > 1) {
    // Varios equipos con el mismo nombre (RETUERTO "B" en aficionados, juveniles y cadetes): decide la competición.
    const scored = pool.map(team => ({ team, score: candidateScore(team, row.competition) })).sort((a, b) => b.score - a.score);
    pool = scored[0].score > scored[1].score ? [scored[0].team] : [];
  }
  if (pool.length !== 1) return null;
  const side = sides(pool[0]);
  return side ? { team: pool[0], side } : null;
}

async function syncSheets(ctx: SyncContext, statsTeams: Set<string>) {
  const { client, state } = ctx;
  const pending = pendingSheets(state, statsTeams);
  if (pending.length) ctx.log(`Actas nuevas por leer: ${pending.length}`);
  for (const { row, owner } of pending) {
    const html = await client.get(`NFG_CmpPartido?${P_JORNADA}&CodActa=${row.actaId}&cod_acta=${row.actaId}`);
    if (!html || !owner) continue;
    const sheet = parseMatchSheet(html, row.actaId);
    if (!sheet.home.starters.length && !sheet.away.starters.length) continue;
    state.sheets[row.actaId] = clubSheetFrom(sheet, owner.side, owner.team.teamCode);
  }
}

/** Días tras el final de una semana a partir de los que sus resultados se dan por definitivos. */
const LEAGUE_FINAL_DAYS = 3;

/** «GRUPO 6 BENJAMIN LIGA B…» (ficha de equipo) y «GRUPO 6» (horarios) son el mismo grupo. */
const groupKey = (name: string) => key(name).match(/^GRUPO\s*\d+/)?.[0].replace(/\s+/g, ' ') ?? key(name);

/** Grupos del club por competición, con el nombre del grupo tal como sale en la consulta de horarios. */
function leagueGroups(config: FvfConfig, state: SyncState) {
  const byCompetition = new Map<string, { groupCode: string; name: string; competition: string; teams: TeamState[] }[]>();
  for (const team of Object.values(state.teams)) {
    if (!team.competitionCode || !team.groupCode || config.teams[team.teamCode]?.hidden) continue;
    const name = team.group ?? state.teamPages[team.teamCode]?.group ?? '';
    const competition = team.competition ?? state.teamPages[team.teamCode]?.competition ?? '';
    const groups = byCompetition.get(team.competitionCode) ?? [];
    const group = groups.find(item => item.groupCode === team.groupCode);
    if (group) group.teams.push(team);
    else groups.push({ groupCode: team.groupCode, name, competition, teams: [team] });
    byCompetition.set(team.competitionCode, groups);
  }
  return byCompetition;
}

/**
 * Semanas ya jugadas en las que hay jornada de cada competición (según el calendario de los
 * equipos del club) y que todavía no se han consultado o cuyos resultados aún pueden cambiar.
 */
export function pendingLeagueWeeks(config: FvfConfig, state: SyncState, now: Date, future = false) {
  const windows = seasonWindows(config.season.start, config.season.end);
  const done = state.leagueWeeks ?? {};
  const pending: { competitionCode: string; window: { start: string; end: string } }[] = [];
  for (const [competitionCode, groups] of leagueGroups(config, state)) {
    const days = new Set<string>();
    for (const group of groups) {
      for (const team of group.teams) {
        for (const fixture of state.teamPages[team.teamCode]?.fixtures ?? []) {
          const day = fixture.date?.match(/^(\d{2})-(\d{2})-(\d{4})$/);
          if (day) days.add(`${day[3]}-${day[2]}-${day[1]}`);
        }
      }
    }
    for (const window of windows) {
      const end = fromIsoDay(window.end).getTime() + DAY / 2;
      if (future ? end <= now.getTime() || fromIsoDay(window.start).getTime() > now.getTime() + 14 * DAY : end > now.getTime()) continue;
      if (![...days].some(day => day >= window.start && day <= window.end)) continue;
      const fetched = done[`${competitionCode}|${window.start}`];
      if (fetched) {
        const at = Date.parse(fetched);
        if (future ? now.getTime() - at < 24 * 3600_000 : at > end + LEAGUE_FINAL_DAYS * DAY || now.getTime() - at < 12 * 3600_000) continue;
      }
      pending.push({ competitionCode, window });
    }
  }
  // Primero lo más reciente: es lo que más interesa en la web.
  return pending.sort((a, b) => future
    ? (Date.parse(done[`${a.competitionCode}|${a.window.start}`] ?? '') || 0) - (Date.parse(done[`${b.competitionCode}|${b.window.start}`] ?? '') || 0) || a.window.start.localeCompare(b.window.start)
    : b.window.start.localeCompare(a.window.start));
}

/** Resultados de todos los equipos de los grupos del club, semana a semana y por competición. */
export async function syncLeagues(ctx: SyncContext) {
  const { client, config, state, now } = ctx;
  state.leagueMatches ??= {};
  state.leagueWeeks ??= {};
  const past = pendingLeagueWeeks(config, state, now);
  // Un máximo de dos consultas de próximas semanas dentro del cupo ya reservado.
  // No se añaden a pendingWork: no provocan ejecuciones encadenadas.
  const future = pendingLeagueWeeks(config, state, now, true).slice(0, 2);
  const pending = [...past.slice(0, 2), ...future, ...past.slice(2)];
  if (!pending.length) return;
  ctx.log(`Semanas de liga por consultar: ${pending.length}`);
  const groups = leagueGroups(config, state);
  for (const { competitionCode, window } of pending) {
    const from = fvfDate(fromIsoDay(window.start));
    const to = fvfDate(fromIsoDay(window.end));
    const html = await client.get(
      `NFG_LstPartidos?${P_HORARIOS}&Consulta=1&Sch_Cod_Temporada=${config.season.fvfCode}&Sch_CodCompeticion=${competitionCode}` +
      `&Sch_Fecha_Desde=${from}&Sch_Fecha_Hasta=${to}&NPcd_PageLines=500`,
    );
    if (!html) continue;
    const rows = parseWeekMatches(html);
    let kept = 0;
    for (const row of rows) {
      // La consulta ya va filtrada por competición; se comprueba también por si la federación ignorara el filtro.
      const group = groups.get(competitionCode)?.find(item => item.name && groupKey(item.name) === groupKey(row.group)
        && (!item.competition || key(item.competition) === key(row.competition)));
      if (!group || isRest(row.home) || isRest(row.away)) continue;
      state.leagueMatches[row.actaId] = { ...row, groupCode: group.groupCode };
      kept += 1;
    }
    state.leagueWeeks[`${competitionCode}|${window.start}`] = now.toISOString();
    ctx.log(`  Liga ${competitionCode}, semana ${from}: ${kept} partidos`);
  }
}

/** Ejecuta la sincronización completa. Nunca lanza por límite de peticiones: devuelve lo que haya. */
function statsTeamsOf(config: FvfConfig, state: SyncState) {
  return new Set(Object.values(state.teams)
    .filter(team => config.teams[team.teamCode]?.playerStats ?? config.playerStatsCategories.includes(categorize(team.prefix, team.competition)))
    .map(team => team.teamCode));
}

function pendingSheets(state: SyncState, statsTeams: Set<string>) {
  const teams = Object.values(state.teams);
  return Object.values(state.weekMatches)
    .filter(row => row.score && !state.sheets[row.actaId]?.rival)
    .map(row => ({ row, owner: teamForRow(row, teams) }))
    .filter(({ owner }) => owner && statsTeams.has(owner.team.teamCode))
    .sort((a, b) => b.row.actaId.localeCompare(a.row.actaId));
}

/** Trabajo pendiente de la carga inicial: si queda y avanza, se lanza otra ejecución enseguida. */
export function pendingWork(config: FvfConfig, state: SyncState, now: Date) {
  const visible = Object.values(state.teams).filter(team => !config.teams[team.teamCode]?.hidden);
  const recentFrom = now.getTime() - 8 * DAY;
  const groups = visible.filter(team => !team.groupCode).length;
  const weeks = seasonWindows(config.season.start, config.season.end)
    .filter(window => fromIsoDay(window.end).getTime() < recentFrom && !state.windows[window.start]).length;
  const teams = visible.filter(team => team.groupCode && needsRefresh(state, now, team)).length;
  const sheets = pendingSheets(state, statsTeamsOf(config, state)).length;
  const leagues = pendingLeagueWeeks(config, state, now).length;
  return { groups, weeks, teams, sheets, leagues, total: groups + weeks + teams + sheets + leagues };
}

export async function runSync(ctx: SyncContext): Promise<void> {
  const statsTeamsFor = () => statsTeamsOf(ctx.config, ctx.state);
  // Fases previas (descubrir equipos, calendarios, actas…). Pueden consumir cupo de sobra
  // durante una carga inicial, así que se les reserva un hueco para los resultados de liga.
  const preSteps: [string, () => Promise<void>][] = [
    ['equipos', () => fetchTeams(ctx)],
    ['semanas recientes', () => syncWindows(ctx, 'recent')],
    ['grupos', () => discoverTeams(ctx)],
    ['calendarios y clasificaciones', () => syncTeamData(ctx, statsTeamsFor())],
    // Las semanas anteriores aportan los códigos de acta de los partidos ya jugados.
    ['semanas anteriores', () => syncWindows(ctx, 'backfill')],
    ['actas', () => syncSheets(ctx, statsTeamsFor())],
  ];
  let throttled = false;
  // Guarda cupo para la fase de ligas: así las tablas de cada grupo se refrescan solas,
  // sin depender de capturas en PDF, aunque las fases previas tengan mucho pendiente.
  ctx.client.setReserve(LEAGUE_REQUEST_RESERVE);
  for (const [name, step] of preSteps) {
    try {
      ctx.log(`— ${name}`);
      await step();
    } catch (error) {
      if (error instanceof FvfThrottledError) {
        // La federación bloquea: no tiene sentido seguir pidiendo, también se salta la liga.
        ctx.warnings.push(`Sincronización parcial (${name}): ${error.message}`);
        ctx.log(`! ${error.message}`);
        if (!ctx.reachable) ctx.failure = error.message;
        throttled = true;
        break;
      }
      if (error instanceof FvfBudgetError) {
        // Agotado el cupo de las fases previas: se detienen, pero la liga usa su reserva.
        ctx.warnings.push(`Sincronización parcial (${name}): ${error.message}`);
        ctx.log(`! ${error.message}`);
        break;
      }
      throw error;
    }
  }
  // Fase de ligas con el cupo reservado (salvo que la federación esté bloqueando).
  ctx.client.setReserve(0);
  if (!throttled) {
    try {
      ctx.log('— resultados de las ligas');
      await syncLeagues(ctx);
    } catch (error) {
      if (error instanceof FvfBudgetError || error instanceof FvfThrottledError) {
        ctx.warnings.push(`Sincronización parcial (resultados de las ligas): ${error.message}`);
        ctx.log(`! ${error.message}`);
        if (!ctx.reachable) ctx.failure = error.message;
      } else {
        throw error;
      }
    }
  }
  updateHealth(ctx.state, Boolean(ctx.reachable), ctx.failure, ctx.now);
}

function prettyCompetition(name: string) {
  const spanish = clean(name.split(' / ')[0]);
  return titleCase(spanish).replace(/\b([123]|H|P)([a-z]{1,2})\b/gi, (match) => match.toUpperCase()).replace(/\(biz\)/i, '').trim();
}

/** La semana de esa fecha se vuelve a leer en cada sincronización (ver syncWindows). */
const isRecentWeek = (iso: string, now: Date) => {
  const at = Date.parse(iso);
  return at >= now.getTime() - 8 * DAY && at <= now.getTime() + 15 * DAY;
};

function statusFor(date: string | null, score: unknown, resultText: string, now: Date): MatchStatus {
  if (score) return 'finished';
  if (resultText && /APL|SUSP|APLAZ|ETEN/i.test(resultText)) return 'postponed';
  if (!date) return 'pending';
  return new Date(date).getTime() < now.getTime() - MATCH_GRACE_MS ? 'pending' : 'scheduled';
}

/** Construye el JSON que consume la web a partir del estado sincronizado. */
export function buildSportsData(config: FvfConfig, state: SyncState, warnings: string[], now: Date): SportsData {
  const visible = Object.values(state.teams).filter(team => !config.teams[team.teamCode]?.hidden);
  const withCategory = visible.map(team => ({ ...team, categoryId: categorize(team.prefix, team.competition) }));
  const naming = nameTeams(withCategory, config.clubNames, config.teams);
  const statsCategories = new Set(config.playerStatsCategories);

  // Partidos: calendario completo de la ficha de equipo + datos de la consulta de horarios.
  const rowsByTeam = new Map<string, { row: WeekMatch; side: 'home' | 'away' }[]>();
  for (const row of Object.values(state.weekMatches)) {
    const owner = teamForRow(row, visible);
    if (!owner) continue;
    const list = rowsByTeam.get(owner.team.teamCode) ?? [];
    list.push({ row, side: owner.side });
    rowsByTeam.set(owner.team.teamCode, list);
  }

  const competitions = new Map<string, Competition>();
  const teams: Team[] = [];
  for (const team of withCategory) {
    const page = state.teamPages[team.teamCode];
    const firstRow = rowsByTeam.get(team.teamCode)?.[0]?.row;
    const competitionName = team.competition ?? page?.competition ?? firstRow?.competition ?? '';
    const groupName = team.group ?? page?.group ?? firstRow?.group ?? '';
    const competitionId = team.groupCode ?? `sin-grupo-${team.teamCode}`;
    if (!competitions.has(competitionId)) {
      competitions.set(competitionId, {
        id: competitionId,
        name: competitionName ? prettyCompetition(competitionName) : 'Competición por confirmar',
        groupName: titleCase(groupName),
        categoryId: team.categoryId,
        seasonId: config.season.id,
        ...(team.groupCode && team.competitionCode ? { fvf: { competitionCode: team.competitionCode, groupCode: team.groupCode } } : {}),
      });
    }
    const names = naming.get(team.teamCode)!;
    teams.push({
      id: names.slug, name: names.name, fvfName: team.fvfName, categoryId: team.categoryId, competitionId,
      playerStats: config.teams[team.teamCode]?.playerStats ?? statsCategories.has(team.categoryId),
      fvf: { teamCode: team.teamCode },
    });
  }
  const teamByCode = new Map(teams.map(team => [team.fvf!.teamCode, team]));
  const updatedAt = state.updatedAt ?? now.toISOString();
  const matches: Match[] = [];

  for (const team of visible) {
    const out = teamByCode.get(team.teamCode)!;
    const rows = rowsByTeam.get(team.teamCode) ?? [];
    const clubKey = key(team.fvfName);
    const page = state.teamPages[team.teamCode];
    const used = new Set<string>();
    const fixtures = page?.fixtures ?? [];
    for (const fixture of fixtures) {
      if (isRest(fixture.home) || isRest(fixture.away)) continue;
      const clubSide = key(fixture.home) === clubKey ? 'home' : 'away';
      const opponent = key(clubSide === 'home' ? fixture.away : fixture.home);
      const row = rows.find(({ row }) => row.round === fixture.round && (key(row.home) === opponent || key(row.away) === opponent))?.row;
      if (row) used.add(row.actaId);
      const score = fixture.score ?? row?.score ?? undefined;
      const fromPage = fixture.date ? madridIso(fixture.date, fixture.time ?? row?.time) : null;
      const fromWeek = row ? madridIso(row.date, row.time) : null;
      // Por jugar: manda el horario semanal, que se lee en cada sincronización. La ficha del equipo puede tener
      // hasta una semana y no enterarse de un cambio de día u hora.
      const when = !score && fromWeek && !fromWeek.timeTbd && isRecentWeek(fromWeek.iso, now) ? fromWeek : fromPage ?? fromWeek;
      matches.push({
        id: row?.actaId ?? `${out.id}-j${fixture.round}`,
        teamId: out.id, competitionId: out.competitionId, round: fixture.round,
        date: when?.iso ?? null, ...(when?.timeTbd ? { timeTbd: true } : {}),
        home: fixture.home ? teamTitle(fixture.home) : 'Rival por confirmar', away: fixture.away ? teamTitle(fixture.away) : 'Rival por confirmar', clubSide,
        venue: row?.venue ? titleCase(row.venue) : 'Por confirmar',
        status: statusFor(when?.iso ?? null, score, row?.resultText ?? '', now),
        ...(score ? { score } : {}),
        ...(row ? { externalId: row.actaId } : {}),
        source: 'Federación Vizcaína de Fútbol', updatedAt, confirmation: 'confirmed',
      });
    }
    // Partidos que solo aparecen en horarios (copas, equipos sin ficha resuelta…).
    for (const { row, side } of rows) {
      if (used.has(row.actaId) || isRest(row.home) || isRest(row.away)) continue;
      if (page && key(row.competition) === key(page.competition) && key(row.group) === key(page.group)) continue;
      const when = madridIso(row.date, row.time);
      matches.push({
        id: row.actaId, teamId: out.id, competitionId: out.competitionId, round: row.round,
        date: when?.iso ?? null, ...(when?.timeTbd ? { timeTbd: true } : {}),
        home: teamTitle(row.home), away: teamTitle(row.away), clubSide: side,
        venue: row.venue ? titleCase(row.venue) : 'Por confirmar',
        status: statusFor(when?.iso ?? null, row.score, row.resultText, now),
        ...(row.score ? { score: row.score } : {}),
        externalId: row.actaId, source: 'Federación Vizcaína de Fútbol', updatedAt, confirmation: 'confirmed',
      });
    }
  }

  const tables: Table[] = [];
  for (const [groupCode, rows] of Object.entries(state.standings)) {
    if (!competitions.has(groupCode)) continue;
    tables.push({
      competitionId: groupCode, updatedAt,
      rows: rows.map((row): Standing => {
        const team = row.teamCode ? teamByCode.get(row.teamCode) : undefined;
        return {
          position: row.position, club: teamTitle(row.name), ...(team ? { teamId: team.id } : {}),
          played: row.played, won: row.won, drawn: row.drawn, lost: row.lost,
          for: row.for ?? 0, against: row.against ?? 0, points: row.points,
          ...(row.form.length ? { form: row.form } : {}),
        };
      }),
    });
  }

  const scorers: Scorer[] = [];
  for (const [groupCode, rows] of Object.entries(state.scorers)) {
    const groupTeams = teams.filter(team => team.competitionId === groupCode && team.playerStats);
    if (!groupTeams.length) continue;
    for (const row of rows) {
      const team = groupTeams.find(item => key(item.fvfName) === key(row.club));
      // Nunca se publican jugadores de otros clubes (aunque un estado antiguo los conserve).
      if (!team) continue;
      scorers.push({
        competitionId: groupCode, name: personName(row.name),
        club: teamTitle(row.club), teamId: team.id, played: row.played, goals: row.goals, penalties: row.penalties,
      });
    }
  }

  const players: PlayerStat[] = [];
  for (const team of teams.filter(item => item.playerStats)) {
    const sheets = Object.values(state.sheets).filter(sheet => sheet.teamCode === team.fvf!.teamCode);
    if (sheets.length) players.push(...aggregatePlayers(team.id, sheets, categoryById(team.categoryId).matchMinutes));
  }

  // Jornadas completas de cada grupo: todos los partidos, también los que no juega el Retuerto.
  // Un mismo partido puede venir del raspado y de una captura manual (id "L…"); si coinciden,
  // gana el raspado (id real y con marcador), para no duplicar filas en la vista de resultados.
  const rank = (row: WeekMatch & { groupCode: string }) =>
    (String(row.actaId).startsWith('L') ? 0 : 2) + (row.score ? 1 : 0);
  const byFixture = new Map<string, WeekMatch & { groupCode: string }>();
  for (const row of Object.values(state.leagueMatches ?? {})) {
    if (!competitions.has(row.groupCode)) continue;
    const fk = `${row.groupCode}|${row.round}|${key(row.home)}|${key(row.away)}`;
    const prev = byFixture.get(fk);
    if (!prev || rank(row) > rank(prev)) byFixture.set(fk, row);
  }
  const results: LeagueResult[] = [];
  for (const row of byFixture.values()) {
    const when = madridIso(row.date, row.time);
    const clubTeam = teams.find(team => team.competitionId === row.groupCode && (key(row.home) === key(team.fvfName) || key(row.away) === key(team.fvfName)));
    results.push({
      id: row.actaId, competitionId: row.groupCode, round: row.round, date: when?.iso ?? null,
      ...(when ? { timeTbd: when.timeTbd } : {}),
      home: teamTitle(row.home), away: teamTitle(row.away),
      status: statusFor(when?.iso ?? null, row.score, row.resultText, now),
      ...(row.score ? { score: row.score } : {}),
      ...(clubTeam ? { teamId: clubTeam.id } : {}),
    });
  }
  results.sort((a, b) => a.competitionId.localeCompare(b.competitionId) || a.round - b.round || (a.date ?? '').localeCompare(b.date ?? ''));

  const usedCategories = new Set(teams.map(team => team.categoryId));
  return {
    sync: { source: 'fvf', updatedAt, seasonId: config.season.id, warnings, failures: state.health?.failures ?? 0 },
    seasons: [{ id: config.season.id, name: config.season.name, fvfCode: config.season.fvfCode }],
    categories: categories.filter(category => usedCategories.has(category.id)).map(({ id, name, order }) => ({ id, name, order })),
    competitions: [...competitions.values()],
    teams: teams.sort(compareTeams(categories)),
    matches: matches.sort((a, b) => (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff')),
    tables, scorers, players, results,
    lineups: lineupsFrom(teams, Object.values(state.sheets)),
  };
}
