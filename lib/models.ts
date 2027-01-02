import type { Position } from './positions';

/**
 * Modelos de dominio de la web. Los datos deportivos llegan normalizados desde
 * la Federación Vizcaína de Fútbol (ver lib/fvf y scripts/sync-fvf.ts) o, si
 * todavía no se ha sincronizado nada, desde los datos de demostración.
 */

export type CategoryId = 'senior' | 'juvenil' | 'cadete' | 'infantil' | 'alevin' | 'benjamin' | 'otros';

export interface Category { id: CategoryId; name: string; order: number }
export interface Season { id: string; name: string; fvfCode?: string }

/** Una competición en un grupo concreto (p. ej. «Primera División 1A · Grupo 1»). */
export interface Competition {
  id: string;
  name: string;
  groupName: string;
  categoryId: CategoryId;
  seasonId: string;
  fvf?: { competitionCode: string; groupCode: string };
}

export interface Team {
  /** Slug estable para la URL, p. ej. «primer-equipo» o «alevin-2016-a». */
  id: string;
  /** Nombre que se muestra en la web. */
  name: string;
  /** Nombre del equipo tal como aparece en la federación, p. ej. «RETUERTO "B"». */
  fvfName: string;
  categoryId: CategoryId;
  competitionId: string;
  /** Si se publican estadísticas individuales de jugadores (ver config/fvf.json). */
  playerStats: boolean;
  fvf?: { teamCode: string };
}

export type MatchStatus = 'scheduled' | 'postponed' | 'finished' | 'pending';

export interface Match {
  id: string;
  teamId: string;
  competitionId: string;
  round: number;
  /** ISO 8601 con zona horaria. Null si la federación no ha fijado fecha. */
  date: string | null;
  /** true si la federación solo ha publicado el día, sin hora. */
  timeTbd?: boolean;
  home: string;
  away: string;
  /** Lado en el que juega el Retuerto. */
  clubSide: 'home' | 'away';
  venue: string;
  status: MatchStatus;
  score?: { home: number; away: number };
  externalId?: string;
  source: string;
  updatedAt: string;
  confirmation: 'unconfirmed' | 'provisional' | 'confirmed';
}

/** Un partido de cualquier equipo de un grupo del club (jornadas completas de la liga). */
export interface LeagueResult {
  /** Código de acta de la federación. */
  id: string;
  competitionId: string;
  round: number;
  date: string | null;
  /** Indica que solo se dispone de fecha. Ausencia en datos antiguos = hora no verificada. */
  timeTbd?: boolean;
  home: string;
  away: string;
  status: MatchStatus;
  score?: { home: number; away: number };
  /** Equipo del club que juega el partido, si lo juega alguno. */
  teamId?: string;
}

export type FormResult = 'W' | 'D' | 'L';

export interface Standing {
  position: number;
  club: string;
  teamId?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  for: number;
  against: number;
  points: number;
  /** Últimos resultados, del más antiguo al más reciente. */
  form?: FormResult[];
}
export interface Table { competitionId: string; rows: Standing[]; updatedAt?: string }

/** Máximo goleador de un grupo (tabla pública «Goleadores» de la federación). */
export interface Scorer {
  competitionId: string;
  name: string;
  club: string;
  teamId?: string;
  played: number;
  goals: number;
  penalties: number;
}

/** Estadísticas acumuladas de un jugador del club, calculadas a partir de las actas. */
export interface PlayerStat {
  teamId: string;
  playerId: string;
  name: string;
  /** Partidos convocado (titular o suplente). */
  called: number;
  starts: number;
  /** Partidos en los que entró desde el banquillo. */
  subIn: number;
  /** Minutos aproximados según titularidades y cambios del acta. */
  minutes: number;
  goals: number;
  penaltyGoals: number;
  ownGoals: number;
  yellow: number;
  red: number;
  /** Dorsal más habitual. */
  number?: number;
  /** Partido a partido (el id coincide con Match.externalId / código de acta). */
  appearances: PlayerAppearance[];
}

export interface PlayerAppearance {
  matchId: string;
  started: boolean;
  minutes: number;
  goals: number;
  goalMinutes: number[];
  yellow: number;
  red: number;
}

export interface Announcement {
  slug: string;
  title: string;
  category: string;
  date: string;
  excerpt: string;
  /** HTML ya renderizado a partir del Markdown del anuncio. */
  html: string;
  pinned: boolean;
  /** Fecha a partir de la cual el anuncio deja de destacarse en portada. */
  expires?: string;
  teamIds: string[];
  /** Foto de portada (ruta de la propia web), su texto alternativo y pie de foto. */
  image?: string;
  imageAlt?: string;
  caption?: string;
  /** Más fotos, después del texto. */
  photos?: string[];
  /** Firma de la noticia. */
  author: string;
  /** Minutos de lectura aproximados. */
  readingMinutes: number;
}

export interface SyncInfo {
  source: 'fvf' | 'demo';
  updatedAt: string;
  seasonId: string;
  warnings: string[];
  /** Ejecuciones seguidas de la sincronización que han fallado. */
  failures?: number;
}

export interface SportsData {
  sync: SyncInfo;
  seasons: Season[];
  categories: Category[];
  competitions: Competition[];
  teams: Team[];
  matches: Match[];
  tables: Table[];
  scorers: Scorer[];
  players: PlayerStat[];
  /** Resultados de todos los equipos de cada grupo, jornada a jornada. */
  results?: LeagueResult[];
  /** Actas del Retuerto partido a partido: alineación, cambios, goles y tarjetas. */
  lineups?: MatchLineup[];
}

export type ClubData = SportsData;

export interface ClubDataProvider { read(): Promise<SportsData> }

/** Un jugador del Retuerto en el acta de un partido. */
export interface LineupPlayer {
  playerId: string;
  /** Puesto, solo si el acta lo trae escrito. */
  position?: Position;
  name: string;
  /** Nombre corto para el campo: «Julen Rodríguez». */
  short: string;
  number?: number;
  starter: boolean;
  /** Minuto en que entró (suplentes) o salió (cambio o expulsión). */
  in?: number | null;
  out?: number | null;
  goals: { minute: number | null; type: 'normal' | 'penalty' | 'own' }[];
  cards: { minute: number | null; color: 'yellow' | 'second-yellow' | 'red' }[];
}

/** Alineación, cambios, goles y tarjetas del Retuerto en un partido (solo datos del club). */
export interface MatchLineup {
  /** Código de acta (coincide con Match.externalId). */
  matchId: string;
  teamId: string;
  players: LineupPlayer[];
  subs: { minute: number | null; inId: string; outId: string }[];
  /** El rival, solo con dorsales (sin nombres). */
  rival?: RivalLineup;
}

export interface RivalPlayer {
  number?: number;
  /** Puesto, solo si el acta lo trae escrito. */
  position?: Position;
  starter: boolean;
  in?: number | null;
  out?: number | null;
  goals: { minute: number | null; type: 'normal' | 'penalty' | 'own' }[];
  cards: { minute: number | null; color: 'yellow' | 'second-yellow' | 'red' }[];
}

export interface RivalLineup {
  players: RivalPlayer[];
  subs: { minute: number | null; inNumber?: number; outNumber?: number }[];
  /** Goles del rival en su propia puerta (cuentan para el Retuerto). */
  ownGoals: { minute: number | null; number?: number }[];
}
