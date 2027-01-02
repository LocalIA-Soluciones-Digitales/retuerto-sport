/**
 * Importa actas capturadas en PDF (pdftotext -raw -enc UTF-8) al estado guardado.
 * Uso: npx tsx scripts/import-actas.ts <dir-con-txt> [--write]
 * Sin --write solo valida (incluye comparación con actas ya guardadas).
 * --repair-own-goals [--write]: verifica el marcador acumulado y corrige únicamente
 * goles en propia puerta demostrados en actas ya guardadas; recalcula sus estadísticas.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { aggregatePlayers, clubSheetFrom, lineupsFrom, type ClubSheet } from '../lib/fvf/players';
import { classifyCapturedGoals, repairCapturedOwnGoals, type CapturedGoal, type Score } from '../lib/fvf/captured-goals';
import { categoryById } from '../lib/fvf/teams';
import type { SportsData } from '../lib/models';
import type { MatchSheet, SheetCard, SheetPlayer, SheetSub, TeamSheet } from '../lib/fvf/parsers';
import type { SyncState } from '../lib/fvf/sync';
import { key } from '../lib/fvf/text';
import { splitPosition } from '../lib/positions';

const root = process.cwd();
const statePath = path.join(root, 'data', 'fvf', 'state.json');
const txtDir = process.argv[2];
const write = process.argv.includes('--write');
const repairOwn = process.argv.includes('--repair-own-goals');
if (!txtDir) { console.error('Falta el directorio con los .txt'); process.exit(1); }

const state = JSON.parse(readFileSync(statePath, 'utf8')) as SyncState;
const teams = Object.values(state.teams);
const weekMatches = Object.values(state.weekMatches);

function teamFor(comp: string, group: string) {
  const cands = teams.filter(t => t.competition === comp);
  if (cands.length === 1) return cands[0];
  return cands.find(t => t.group === group) ?? cands[0] ?? null;
}

// name(key) -> federation id, por teamCode, a partir de las actas ya guardadas.
const idMaps = new Map<string, Map<string, string>>();
for (const sheet of Object.values(state.sheets)) {
  const m = idMaps.get(sheet.teamCode) ?? new Map<string, string>();
  for (const p of sheet.players) if (p.id && p.name) m.set(key(p.name), p.id);
  idMaps.set(sheet.teamCode, m);
}

const RETUERTO = (name: string) => /RETUERTO/i.test(name);

function normLines(txt: string): string[] {
  return txt.split('\n').map(l => l.replace(/[\uE000-\uF8FF\u00a0]/g, ' ').replace(/\s+/g, ' ').trim());
}

/** Agrupa líneas de un tramo en entradas que empiezan por dorsal («N» o «N NOMBRE», con continuación). */
function rosterEntries(lines: string[]): SheetPlayer[] {
  const out: SheetPlayer[] = [];
  let cur: { number?: number; parts: string[] } | null = null;
  const flush = () => {
    if (cur) {
      const name = cur.parts.join(' ').replace(/\s+/g, ' ').trim();
      if (name && !/[:]/.test(name)) out.push({ number: cur.number, ...splitPosition(name) });
    }
    cur = null;
  };
  for (const l of lines) {
    if (!l) continue;
    const m = l.match(/^(\d{1,2})\b\s*(.*)$/);
    if (m) { flush(); cur = { number: +m[1], parts: m[2] ? [m[2]] : [] }; }
    else if (cur) cur.parts.push(l);
  }
  flush();
  return out;
}

/** Entradas de cambios: cada línea «N [ (MM') ] NOMBRE», con continuación. Devuelve {number, minute, name}. */
function subEntries(lines: string[]): { number?: number; minute: number | null; name: string }[] {
  const out: { number?: number; minute: number | null; name: string }[] = [];
  let cur: { number?: number; minute: number | null; parts: string[] } | null = null;
  const flush = () => {
    if (cur) {
      const name = cur.parts.join(' ').replace(/\s+/g, ' ').trim();
      if (name && !/[:]/.test(name) && !/Entrenatzail|Delegatu/i.test(name)) out.push({ number: cur.number, minute: cur.minute, name });
    }
    cur = null;
  };
  for (const l of lines) {
    if (!l) continue;
    const m = l.match(/^(\d{1,2})\b\s*(?:\((\d+)'(?:\+\d+)?\))?\s*(.*)$/);
    if (m) { flush(); cur = { number: +m[1], minute: m[2] ? +m[2] : null, parts: m[3] ? [m[3]] : [] }; }
    else if (cur) cur.parts.push(l);
  }
  flush();
  return out;
}

/** Tarjetas: «(MM') NOMBRE» con continuación. Color no consta en el texto: amarilla por defecto. */
function cardEntries(lines: string[]): { minute: number | null; name: string }[] {
  const out: { minute: number | null; name: string }[] = [];
  let cur: { minute: number | null; parts: string[] } | null = null;
  const flush = () => {
    if (cur) { const name = cur.parts.join(' ').replace(/\s+/g, ' ').trim(); if (name) out.push({ minute: cur.minute, name }); }
    cur = null;
  };
  for (const l of lines) {
    if (!l) continue;
    const m = l.match(/^\((\d+)'(?:\+\d+)?\)\s*(.*)$/);
    if (m) { flush(); cur = { minute: +m[1], parts: m[2] ? [m[2]] : [] }; }
    else if (cur) cur.parts.push(l);
  }
  flush();
  return out;
}

const MARKERS = ['Golak', 'Titularrak', 'Ordezkoak', 'Langile Teknikoak', 'Ordezkapenak', 'Txartelak', 'Ekintzak', 'Babesle ofizialak', 'Gola Penaltia Bere Atean'];
const isMarker = (l: string) => MARKERS.includes(l);
/** Fin de un bloque de cambios/tarjetas: otro marcador, cuerpo técnico o pie de página. */
const isStop = (l: string) => isMarker(l) || /Entrenatzail|Delegatu|Babesle|FEDERAK|INTERESGARRIA|Pribatutasun|HARREMAN|Cookie|Lege Oharra/i.test(l);

function parseActa(lines: string[]): { round: number; comp: string; group: string; sheet: Omit<MatchSheet, 'actaId'>; goalsVerified: boolean; goalScore: Score } | 'empty' | null {
  const idx = (name: string, from = 0) => { for (let i = from; i < lines.length; i++) if (lines[i] === name) return i; return -1; };
  // cabecera
  let round = NaN, group = '', comp = '';
  for (const l of lines) { const m = l.match(/Jardunaldia\s+(\d+)\s+\d{2}-\d{2}-\d{4}/); if (m) { round = +m[1]; break; } }
  for (const l of lines) { if (/\(GRUPO\s*\d+\)/.test(l) && /(MAILA|LIGA|TXIKI)/.test(l)) { const g = l.match(/\((GRUPO\s*\d+)\)\s*$/); group = g ? g[1] : ''; comp = l.replace(/\s*\(GRUPO\s*\d+\)\s*$/, '').trim(); break; } }

  const t1 = idx('Titularrak');
  const t2 = idx('Titularrak', t1 + 1);
  if (t1 < 0 || t2 < 0) return null;
  const o1 = idx('Ordezkoak', t1), o1v = o1 > t1 && o1 < t2 ? o1 : -1;   // Ordezkoak es opcional (acta sin suplentes)
  const o2 = idx('Ordezkoak', t2), o2v = o2 > t2 ? o2 : -1;
  const lt1 = idx('Langile Teknikoak', t1), lt1v = lt1 > t1 && lt1 < t2 ? lt1 : -1;
  const lt2 = idx('Langile Teknikoak', t2), lt2v = lt2 > t2 ? lt2 : -1;
  // Fin de la plantilla visitante: primer marcador de acciones/pie tras t2.
  let endAway = lines.length;
  for (let i = t2 + 1; i < lines.length; i++) if (['Ordezkapenak', 'Txartelak', 'Babesle ofizialak', 'Ekintzak'].includes(lines[i])) { endAway = i; break; }

  const nameBefore = (i: number) => { let j = i - 1; while (j >= 0 && (!lines[j] || isMarker(lines[j]))) j--; return j >= 0 ? lines[j] : ''; };
  const homeName = nameBefore(t1), awayName = nameBefore(t2);

  const firstPos = (...xs: number[]) => { const v = xs.filter(x => x >= 0); return v.length ? Math.min(...v) : -1; };
  const homeStartEnd = firstPos(o1v, lt1v, t2 - 1);
  const homeStarters = rosterEntries(lines.slice(t1 + 1, homeStartEnd >= 0 ? homeStartEnd : t2));
  const homeBench = o1v >= 0 ? rosterEntries(lines.slice(o1v + 1, lt1v >= 0 ? lt1v : t2)) : [];
  const awayStartEnd = firstPos(o2v, lt2v, endAway);
  const awayStarters = rosterEntries(lines.slice(t2 + 1, awayStartEnd >= 0 ? awayStartEnd : endAway));
  const awayBench = o2v >= 0 ? rosterEntries(lines.slice(o2v + 1, lt2v >= 0 ? lt2v : endAway)) : [];
  if (!homeStarters.length && !awayStarters.length) return 'empty'; // acta vacía (equipo no presentado)

  // Goles: tramo [Golak, homeName). Línea «H - A (MM') NOMBRE» con marcador acumulado.
  const g = idx('Golak');
  const goalLines = lines.slice(g + 1, t1);
  const goalRows: CapturedGoal[] = [];
  {
    let cur: { h: number; a: number; minute: number | null; parts: string[] } | null = null;
    const flush = () => {
      if (cur) {
        const name = cur.parts.join(' ').replace(/\s+/g, ' ').trim();
        goalRows.push({ name, minute: cur.minute, home: cur.h, away: cur.a });
      }
      cur = null;
    };
    for (const l of goalLines) {
      if (!l || isMarker(l) || l === homeName) continue;
      const m = l.match(/^(\d+)\s*-\s*(\d+)\s*\((\d+)'(?:\+\d+)?\)\s*(.*)$/);
      if (m) { flush(); cur = { h: +m[1], a: +m[2], minute: +m[3], parts: m[4] ? [m[4]] : [] }; }
      else if (cur) cur.parts.push(l);
    }
    flush();
  }

  // Cambios y tarjetas: se asignan por pertenencia a la plantilla, no por posición (el orden
  // Ordezkapenak/Txartelak varía entre actas). Se busca en todo el documento tras las plantillas.
  const blocks = (marker: string) => {
    const res: string[][] = [];
    for (let i = t2; i < lines.length; i++) {
      if (lines[i] === marker) {
        const seg: string[] = [];
        for (let j = i + 1; j < lines.length && !isStop(lines[j]); j++) seg.push(lines[j]);
        res.push(seg);
      }
    }
    return res;
  };
  const subBlocks = blocks('Ordezkapenak');
  const cardBlocks = blocks('Txartelak');

  const homeKeys = new Set([...homeStarters, ...homeBench].map(p => key(p.name)));
  const awayKeys = new Set([...awayStarters, ...awayBench].map(p => key(p.name)));
  const sideOfName = (name: string): 'home' | 'away' | null => homeKeys.has(key(name)) ? 'home' : awayKeys.has(key(name)) ? 'away' : null;

  const homeSubs: SheetSub[] = [], awaySubs: SheetSub[] = [];
  for (const seg of subBlocks) {
    const entries = subEntries(seg);
    for (let i = 0; i + 1 < entries.length; i += 2) {
      const a = entries[i], b = entries[i + 1];
      const inE = a.minute == null ? a : (b.minute == null ? b : a); // el que no trae minuto es el que entra
      const outE = inE === a ? b : a;
      const minute = outE.minute ?? inE.minute;
      const sub: SheetSub = { inName: inE.name, outName: outE.name, minute };
      const side = sideOfName(inE.name) ?? sideOfName(outE.name);
      (side === 'away' ? awaySubs : homeSubs).push(sub);
    }
  }

  const homeCards: SheetCard[] = [], awayCards: SheetCard[] = [];
  for (const seg of cardBlocks) {
    for (const c of cardEntries(seg)) {
      const card: SheetCard = { name: c.name, minute: c.minute, color: 'yellow' };
      const side = sideOfName(c.name);
      (side === 'away' ? awayCards : homeCards).push(card); // staff/desconocidos -> home (clubSheetFrom los filtra por plantilla)
    }
  }

  const classified = classifyCapturedGoals(goalRows, [...homeStarters, ...homeBench], [...awayStarters, ...awayBench]);
  const mk = (name: string, starters: SheetPlayer[], bench: SheetPlayer[], subs: SheetSub[], cards: SheetCard[]): TeamSheet => ({ name, starters, bench, subs, cards });
  return {
    round, comp, group, goalsVerified: classified.consistent, goalScore: classified.score,
    sheet: {
      home: mk(homeName, homeStarters, homeBench, homeSubs, homeCards),
      away: mk(awayName, awayStarters, awayBench, awaySubs, awayCards),
      goals: classified.goals,
    },
  };
}

// ---- recorrido ----
const files = readdirSync(txtDir).filter(f => f.endsWith('.txt'));
let added = 0, skipped = 0, failed = 0, verified = 0, corrected = 0;
const repairedIds = new Set<string>();
const problems: string[] = [];
const dupChecks: string[] = [];

for (const f of files.sort()) {
  const lines = normLines(readFileSync(path.join(txtDir, f), 'utf8'));
  const parsed = parseActa(lines);
  if (parsed === 'empty') { skipped++; problems.push(`${f}: acta vacía (equipo no presentado), sin estadísticas`); continue; }
  if (!parsed) { failed++; problems.push(`${f}: no se pudo segmentar`); continue; }
  const { round, comp, group, sheet, goalsVerified, goalScore } = parsed;
  // No basta con el grupo y la jornada: podrían coincidir dos equipos del club.
  const candidates = weekMatches.filter(m => m.round === round && key(m.home) === key(sheet.home.name) && key(m.away) === key(sheet.away.name));
  const strict = candidates.filter(m => key(m.competition) === key(comp) && key(m.group) === key(group));
  const wm = strict.length === 1 ? strict[0] : candidates.length === 1 ? candidates[0] : undefined;
  if (!wm) { failed++; problems.push(`${f}: sin weekMatch (r${round} ${comp} ${group})`); continue; }
  const team = teamFor(wm.competition, wm.group);
  if (!team) { failed++; problems.push(`${f}: sin teamCode`); continue; }
  const side: 'home' | 'away' = RETUERTO(sheet.home.name) ? 'home' : 'away';

  // inyectar ids conocidos por nombre
  const idMap = idMaps.get(team.teamCode);
  if (idMap) for (const g of ['home', 'away'] as const) for (const p of [...sheet[g].starters, ...sheet[g].bench]) { const id = idMap.get(key(p.name)); if (id) p.id = id; }

  const full: MatchSheet = { actaId: wm.actaId, ...sheet };
  const club = clubSheetFrom(full, side, team.teamCode);

  const existing: ClubSheet | undefined = state.sheets[wm.actaId];
  const scoreVerified = goalsVerified && wm.score && goalScore.home === wm.score.home && goalScore.away === wm.score.away;
  if (repairOwn) {
    if (!existing || !scoreVerified) { skipped++; problems.push(`${f} acta=${wm.actaId}: no reparada (sin acta previa o marcador acumulado no verificable)`); continue; }
    const repaired = repairCapturedOwnGoals(existing, club);
    if (!repaired) { skipped++; problems.push(`${f} acta=${wm.actaId}: no reparada (eventos no coinciden inequívocamente)`); continue; }
    verified++;
    if (JSON.stringify(existing) !== JSON.stringify(repaired)) {
      const count = (s: ClubSheet) => [...s.goals, ...(s.rival?.goals ?? [])].filter(g => g.type === 'own').length;
      const delta = count(repaired) - count(existing);
      corrected += delta;
      repairedIds.add(wm.actaId);
      console.log(`Corregida acta=${wm.actaId}: +${delta} gol(es) en propia puerta`);
      if (write) state.sheets[wm.actaId] = repaired;
    }
    continue;
  }
  if (existing) {
    // validación contra verdad conocida
    const a = existing.players.map(p => p.name).sort();
    const b = club.players.map(p => p.name).sort();
    const same = JSON.stringify(a) === JSON.stringify(b);
    const gg = existing.goals.length === club.goals.length;
    dupChecks.push(`${f} acta=${wm.actaId}: jugadores ${same ? 'OK' : 'DIF(' + existing.players.length + ' vs ' + club.players.length + ')'} · goles ${existing.goals.length}/${club.goals.length}${gg ? '' : ' DIF'} · tarj ${existing.cards.length}/${club.cards.length} · cambios ${existing.subs.length}/${club.subs.length}`);
    skipped++;
    continue;
  }
  // Una captura ambigua no puede aportar goles atribuidos a un jugador.
  if (!scoreVerified && (full.goals.length || !goalsVerified)) {
    problems.push(`${f} acta=${wm.actaId}: cronología/autoría no verificable; no se importa automáticamente`);
    skipped++;
    continue;
  }
  // verificación: nº de goles parseados debe cuadrar con el marcador del partido
  const totalGoals = full.goals.length;
  const scoreSum = wm.score ? wm.score.home + wm.score.away : null;
  const nStart = full[side].starters.length;
  if (scoreSum !== null && totalGoals !== scoreSum) problems.push(`${f} acta=${wm.actaId} (${team.label}): goles ${totalGoals} ≠ marcador ${wm.resultText}`);
  if (nStart < 7) problems.push(`${f} acta=${wm.actaId} (${team.label}): solo ${nStart} titulares Retuerto`);
  if (write) state.sheets[wm.actaId] = club;
  added++;
}

console.log('=== comparación con actas ya guardadas (ground truth) ===');
for (const d of dupChecks) console.log(' ', d);
console.log('\n=== problemas ===');
for (const p of problems) console.log(' ', p);
console.log(`\nnuevas: ${added} · ya existían (saltadas): ${skipped} · fallidas: ${failed}`);
if (repairOwn) {
  console.log(`\nVerificadas: ${verified} · actas corregidas: ${repairedIds.size} · goles corregidos: ${corrected}`);
  if (write && corrected) {
    // Solo se recalculan las estadísticas de jugadores y alineaciones; no se cambia
    // el marcador oficial, horarios, clasificaciones ni fecha de sincronización.
    const seasonPath = path.join(root, 'data', 'fvf', 'season.json');
    const season: SportsData = JSON.parse(readFileSync(seasonPath, 'utf8'));
    const sheets = Object.values(state.sheets) as ClubSheet[];
    const changedTeams = new Set(sheets.filter(s => repairedIds.has(s.actaId)).map(s => s.teamCode));
    const affected = season.teams.filter(t => t.playerStats && t.fvf && changedTeams.has(t.fvf.teamCode));
    const updatedStats = new Map(affected.map(t => [t.id, aggregatePlayers(t.id, sheets.filter(s => s.teamCode === t.fvf!.teamCode), categoryById(t.categoryId).matchMinutes)]));
    // Conservar el orden de bloques de los equipos y de las alineaciones del snapshot.
    const emitted = new Set<string>();
    season.players = (season.players ?? []).flatMap(p => {
      const replacement = updatedStats.get(p.teamId);
      if (!replacement) return [p];
      if (emitted.has(p.teamId)) return [];
      emitted.add(p.teamId);
      return replacement;
    });
    const updatedLineups = new Map(lineupsFrom(season.teams, sheets.filter(s => repairedIds.has(s.actaId))).map(l => [l.matchId, l]));
    season.lineups = (season.lineups ?? []).map(l => updatedLineups.get(l.matchId) ?? l);
    writeFileSync(statePath, JSON.stringify(state, null, 1) + '\n');
    writeFileSync(seasonPath, JSON.stringify(season, null, 1) + '\n');
  }
} else if (write) {
  state.updatedAt = new Date().toISOString();
  writeFileSync(statePath, JSON.stringify(state, null, 1) + '\n');
  console.log(`\nEscrito ${statePath} · total actas ahora: ${Object.keys(state.sheets).length}`);
} else {
  console.log('\n(dry-run; usa --write para guardar)');
}
