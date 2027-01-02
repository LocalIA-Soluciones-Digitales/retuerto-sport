/**
 * Parsers del HTML público de la plataforma NFG de la Federación Vizcaína de Fútbol
 * (https://www.fvf-bff.eus/pnfg/). Cada función recibe el HTML ya decodificado y
 * devuelve datos «en bruto», con los nombres tal como los publica la federación.
 *
 * Nota: la federación ofusca con JavaScript algunos marcadores (actas y vista por
 * jornada). Este código no intenta descifrarlos: los resultados se toman solo de las
 * vistas donde se publican en claro (horarios, ficha de equipo y clasificación).
 */
import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import type { FormResult } from '../models';
import { clean, toInt } from './text';
import { parsePosition, splitPosition, type Position } from '../positions';

export interface FvfOption { code: string; name: string }

export interface ClubTeam {
  teamCode: string;
  /** Etiqueta completa, p. ej. «ALE A - SD RETUERTO SPORT 2016 A». */
  label: string;
  /** Prefijo de competición de la etiqueta, p. ej. «ALE A». */
  prefix: string;
  /** Nombre del equipo en su grupo, p. ej. «SD RETUERTO SPORT 2016 A». */
  fvfName: string;
}

export interface WeekMatch {
  actaId: string;
  date: string;
  time: string;
  competition: string;
  group: string;
  home: string;
  away: string;
  venue: string;
  round: number;
  score: { home: number; away: number } | null;
  /** Texto del resultado cuando no es un marcador (p. ej. «APL.»). */
  resultText: string;
}

export interface StandingRow {
  position: number;
  name: string;
  teamCode?: string;
  points: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  for: number | null;
  against: number | null;
  form: FormResult[];
}

export interface ScorerRow { name: string; club: string; group: string; played: number; goals: number; penalties: number }

export interface TeamFixture {
  round: number;
  home: string;
  away: string;
  date: string | null;
  time: string | null;
  score: { home: number; away: number } | null;
}

export interface TeamPage { name: string; competition: string; group: string; fixtures: TeamFixture[] }

export interface SheetPlayer { id?: string; number?: number; name: string; /** Puesto, solo si el acta lo trae. */ position?: Position }
export interface SheetSub { inName: string; outName: string; minute: number | null }
export interface SheetCard { name: string; minute: number | null; color: 'yellow' | 'second-yellow' | 'red' }
export interface TeamSheet { name: string; starters: SheetPlayer[]; bench: SheetPlayer[]; subs: SheetSub[]; cards: SheetCard[] }
export interface SheetGoal { name: string; minute: number | null; type: 'normal' | 'penalty' | 'own' }
export interface MatchSheet { actaId: string; home: TeamSheet; away: TeamSheet; goals: SheetGoal[] }

/** Lee los arrays JavaScript que devuelven los endpoints *_Exec («new Array("cod","texto",...)»). */
export function parseJsArray(html: string, variable?: string): FvfOption[] {
  const pattern = variable
    ? new RegExp(`${variable}\\s*=\\s*new Array\\(([\\s\\S]*?)\\);`)
    : /new Array\(([\s\S]*?)\);/;
  const body = html.match(pattern)?.[1];
  if (!body) return [];
  const values = [...body.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)].map(match => match[1] ?? match[2] ?? '');
  const options: FvfOption[] = [];
  for (let index = 0; index + 1 < values.length; index += 2) {
    const code = clean(values[index]);
    if (code && code !== '0') options.push({ code, name: clean(values[index + 1]) });
  }
  return options;
}

/** Equipos de un club en una temporada (NFG_LstPartidos_Exe?Sch_Clave_Acceso_Club=…). */
export function parseClubTeams(html: string): ClubTeam[] {
  return parseJsArray(html, 'Equipos').map(({ code, name }) => {
    const [prefix, ...rest] = name.split(' - ');
    return { teamCode: code, label: name, prefix: clean(prefix), fvfName: clean(rest.join(' - ')) || clean(prefix) };
  });
}

/** Opciones de un <select> por su atributo name. */
export function parseSelect(html: string, name: string): FvfOption[] {
  const $ = cheerio.load(html);
  return $(`select[name="${name}"] option`).toArray()
    .map(option => ({ code: clean($(option).attr('value')), name: clean($(option).text()) }))
    .filter(option => option.code && option.code !== '0');
}

const scorePattern = /^(\d+)\s*-\s*(\d+)$/;
function parseScore(text: string): { home: number; away: number } | null {
  const match = clean(text).match(scorePattern);
  return match ? { home: Number(match[1]), away: Number(match[2]) } : null;
}

/** Horarios de partidos de un club en un rango de fechas (NFG_LstPartidos). */
export function parseWeekMatches(html: string): WeekMatch[] {
  const $ = cheerio.load(html);
  const matches: WeekMatch[] = [];
  // Una misma tabla puede contener varios días: cada día empieza con una fila de cabecera con la fecha.
  let date = '';
  let competition = '';
  let group = '';
  $('table').each((_, table) => {
    $(table).find('tr').each((__, row) => {
      const cells = $(row).children('td, th').toArray();
      if (cells.length === 1) {
        const day = clean($(cells[0]).text()).match(/^\d{2}-\d{2}-\d{4}/)?.[0];
        if (day) { date = day; competition = ''; group = ''; }
        return;
      }
      if (!date || cells.length < 2) return;
      const first = clean($(cells[0]).text());
      if (/^(Kodea|C[oó]digo)$/i.test(first)) {
        const cell = $(cells[1]);
        competition = clean(cell.find('strong').first().text());
        group = clean(cell.text().replace(cell.find('strong').first().text(), '')).replace(/^,\s*/, '');
        return;
      }
      if (!/^\d{5,}$/.test(first) || cells.length < 8) return;
      const teams = $(cells[1]).html()?.split(/<br\s*\/?>/i).map(part => clean(cheerio.load(part).text())) ?? [];
      const result = clean($(cells[7]).text());
      matches.push({
        actaId: first, date, competition, group,
        home: teams[0] ?? '', away: teams[1] ?? '',
        venue: clean($(cells[4]).text()),
        time: clean($(cells[5]).text()),
        round: toInt($(cells[6]).text()),
        score: parseScore(result),
        resultText: result === '-' ? '' : result,
      });
    });
  });
  return matches;
}

const formTitles: Record<string, FormResult> = {
  ganadua: 'W', ganado: 'W', irabazia: 'W',
  lotuta: 'D', empatado: 'D', berdinduta: 'D',
  galdua: 'L', perdido: 'L',
};
function parseForm($: cheerio.CheerioAPI, cell: Element): FormResult[] {
  return $(cell).find('span[title]').toArray()
    .map(span => formTitles[clean($(span).attr('title')).toLowerCase()])
    .filter((value): value is FormResult => Boolean(value));
}

function teamCodeFrom(href: string | undefined) {
  return href?.match(/codequipo=(\d+)/i)?.[1];
}

/** Clasificación de un grupo (NFG_VisClasificacion). Usa la tabla detallada si existe. */
export function parseStandings(html: string): StandingRow[] {
  const $ = cheerio.load(html);
  const detail = $('#CL_Detalle');
  const summary = $('#CL_Resumen');
  const container = detail.length ? detail : summary.length ? summary : $('body');
  const isDetail = detail.length > 0;
  const rows: StandingRow[] = [];
  container.find('tr').each((_, row) => {
    const cells = $(row).children('td').toArray();
    const link = $(row).find('a[href*="codequipo="]').first();
    if (!link.length) return;
    const nameIndex = cells.findIndex(cell => $(cell).find('a[href*="codequipo="]').length > 0);
    const n = (offset: number) => toInt($(cells[nameIndex + offset]).text());
    const formCell = cells.find(cell => $(cell).find('span[title]').length > 0);
    const base = { position: toInt($(cells[nameIndex - 1]).text()), name: clean(link.text()), teamCode: teamCodeFrom(link.attr('href')), points: n(1) };
    if (isDetail) {
      // Ptos | Casa J G E P | Fuera J G E P | GF GC | Forma | Sanción
      rows.push({
        ...base,
        played: n(2) + n(6), won: n(3) + n(7), drawn: n(4) + n(8), lost: n(5) + n(9),
        for: n(10), against: n(11),
        form: formCell ? parseForm($, formCell) : [],
      });
    } else {
      rows.push({ ...base, played: n(2), won: n(3), drawn: n(4), lost: n(5), for: null, against: null, form: formCell ? parseForm($, formCell) : [] });
    }
  });
  return rows;
}

/** Tabla de goleadores de un grupo (NFG_CMP_Goleadores). */
export function parseScorers(html: string): ScorerRow[] {
  const $ = cheerio.load(html);
  const rows: ScorerRow[] = [];
  $('tr').each((_, row) => {
    const cells = $(row).children('td').toArray();
    if (cells.length < 5) return;
    const goalsCell = $(cells[4]);
    const goalsText = clean(goalsCell.find('strong').first().text());
    if (!/^\d+$/.test(goalsText)) return;
    const name = clean($(cells[0]).text());
    if (!name.includes(',')) return;
    rows.push({
      name,
      club: clean($(cells[1]).text()),
      group: clean($(cells[2]).text()),
      played: toInt($(cells[3]).text()),
      goals: Number(goalsText),
      penalties: toInt(goalsCell.text().match(/\((\d+)\s*[IP]\)/)?.[1] ?? '0'),
    });
  });
  return rows;
}

/** Ficha de un equipo en su grupo (NFG_VisCompeticiones_Grupo): calendario completo con resultados. */
export function parseTeamPage(html: string): TeamPage {
  const $ = cheerio.load(html);
  const name = clean($('h4.la_roja_regular_titulo1').first().text());
  const info = $('h4.la_roja_regular_titulo1').first().parent().find('h5').first();
  const infoParts = (info.html() ?? '').split(/<br\s*\/?>/i).map(part => clean(cheerio.load(part).text()));
  const competition = infoParts[0] ?? '';
  const group = clean((infoParts.find(part => /^Grupo:/i.test(part)) ?? '').replace(/^Grupo:/i, ''));
  const fixtures: TeamFixture[] = [];
  $('tr').each((_, row) => {
    const cells = $(row).children('td').toArray();
    if (cells.length !== 3) return;
    const round = clean($(cells[0]).text());
    if (!/^\d+$/.test(round)) return;
    const lines = $(cells[1]).find('h5').toArray().map(h5 => clean($(h5).text()));
    // La línea de fecha se reconoce por su formato, no por su posición: si la federación omite
    // un equipo (rival sin asignar), la fecha no debe tomarse por el nombre del rival.
    const datePattern = /^\d{2}-\d{2}-\d{4}/;
    const when = lines.find(line => datePattern.test(line)) ?? '';
    const sides = lines.filter(line => line && !datePattern.test(line));
    if (!sides.length || (sides.length < 2 && !when)) return;
    const bold = $(cells[2]).find('b').toArray().map(b => clean($(b).text()));
    const score = bold.length === 2 && bold.every(value => /^\d+$/.test(value)) ? { home: Number(bold[0]), away: Number(bold[1]) } : null;
    fixtures.push({
      round: Number(round),
      home: sides[0], away: sides[1] ?? '',
      date: when.match(/\d{2}-\d{2}-\d{4}/)?.[0] ?? null,
      time: when.match(/\d{1,2}:\d{2}/)?.[0] ?? null,
      score,
    });
  });
  return { name, competition, group, fixtures };
}

const minuteOf = (text: string) => {
  const match = text.match(/\((\d+)'?\)/);
  return match ? Number(match[1]) : null;
};
const stripMinute = (text: string) => clean(text.replace(/\(\d+'?\)/, ''));

function cardColor(src: string): SheetCard['color'] {
  const value = src.toLowerCase();
  if (/(doble|2am|seg)/.test(value)) return 'second-yellow';
  if (/roj|gorri|red/.test(value)) return 'red';
  return 'yellow';
}

function parseSheetPlayers($: cheerio.CheerioAPI, table: cheerio.Cheerio<Element>): SheetPlayer[] {
  return table.find('tr').toArray().map(row => {
    const cells = $(row).children('td');
    const id = ($(row).attr('onclick') ?? '').match(/jugador=(\d+)/)?.[1];
    const number = toInt(cells.eq(0).text(), NaN);
    // Las actas no suelen traer el puesto; si viene (en otra columna o entre paréntesis), se respeta.
    const { name, position: inName } = splitPosition(clean(cells.eq(1).text()));
    const position = inName ?? cells.slice(2).toArray().map(cell => parsePosition(clean($(cell).text()))).find(Boolean);
    return { id, number: Number.isNaN(number) ? undefined : number, name, ...(position ? { position } : {}) };
  }).filter(player => player.name);
}

function parseTeamSheet($: cheerio.CheerioAPI, nodes: cheerio.Cheerio<Element>, name: string): TeamSheet {
  const sheet: TeamSheet = { name, starters: [], bench: [], subs: [], cards: [] };
  let section = '';
  nodes.each((_, node) => {
    const element = $(node);
    const heading = clean(element.is('h4, h5') ? element.text() : '');
    if (heading) {
      if (/^(Titularrak|Titulares)$/i.test(heading)) section = 'starters';
      else if (/^(Ordezkoak|Suplentes)$/i.test(heading)) section = 'bench';
      else if (/^(Ordezkapenak|Sustituciones|Cambios)$/i.test(heading)) section = 'subs';
      else if (/^(Txartelak|Tarjetas)$/i.test(heading)) section = 'cards';
      else section = '';
      return;
    }
    if (!element.is('table')) return;
    if (section === 'starters') sheet.starters.push(...parseSheetPlayers($, element));
    else if (section === 'bench') sheet.bench.push(...parseSheetPlayers($, element));
    else if (section === 'subs') {
      const rows = element.find('tr').toArray();
      const incoming = rows.find(row => $(row).find('.fa-arrow-left').length);
      const outgoing = rows.find(row => $(row).find('.fa-arrow-right').length);
      if (!incoming || !outgoing) return;
      const outText = clean($(outgoing).children('td').eq(1).text());
      sheet.subs.push({ inName: clean($(incoming).children('td').eq(1).text()), outName: stripMinute(outText), minute: minuteOf(outText) });
    } else if (section === 'cards') {
      element.find('tr').each((__, row) => {
        const text = clean($(row).children('td').eq(1).text());
        if (!text) return;
        sheet.cards.push({ name: stripMinute(text), minute: minuteOf(text), color: cardColor($(row).find('img').attr('src') ?? '') });
      });
    }
  });
  return sheet;
}

/** Acta de un partido (NFG_CmpPartido): alineaciones, cambios, goles y tarjetas. */
export function parseMatchSheet(html: string, actaId: string): MatchSheet {
  const $ = cheerio.load(html);
  const homeName = clean($('.font_widgetL').first().text());
  const awayName = clean($('.font_widgetV').first().text());

  // Cada equipo tiene su bloque con «Titularrak … Txartelak». Se recorren en orden de documento.
  const blocks = $('h5, h4, table').toArray();
  const starts = blocks
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => /^(Titularrak|Titulares)$/i.test(clean($(node).text())) && $(node).is('h5, h4'))
    .map(({ index }) => index);
  const sliceFor = (from: number, to: number) => $(blocks.slice(from, to));
  const home = starts[0] !== undefined ? parseTeamSheet($, sliceFor(starts[0], starts[1] ?? blocks.length), homeName) : parseTeamSheet($, $([]), homeName);
  const away = starts[1] !== undefined ? parseTeamSheet($, sliceFor(starts[1], blocks.length), awayName) : parseTeamSheet($, $([]), awayName);

  const goals: SheetGoal[] = [];
  const goalTable = $('.number').filter((_, el) => /^(Golak|Goles)$/i.test(clean($(el).text()))).first().next('.desc').find('table').first();
  goalTable.find('tr').each((_, row) => {
    const cells = $(row).children('td');
    if (cells.length < 2) return;
    const title = clean(cells.eq(0).find('a[title]').attr('title')).toLowerCase();
    const text = clean(cells.eq(1).text());
    if (!text) return;
    const type: SheetGoal['type'] = /penalti/.test(title) ? 'penalty' : /(atean|propia|own)/.test(title) ? 'own' : 'normal';
    goals.push({ name: stripMinute(text), minute: minuteOf(text), type });
  });
  return { actaId, home, away, goals };
}
