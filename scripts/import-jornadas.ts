/**
 * Importa jornadas completas de liga (todos los partidos de cada grupo) desde los
 * calendarios capturados en PDF y parseados a parsed-jornadas.json.
 * Solo se cargan los grupos validados contra la clasificación (MISS:0).
 * Uso: npx tsx scripts/import-jornadas.ts <parsed-jornadas.json> [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { WeekMatch } from '../lib/fvf/parsers';
import type { SyncState } from '../lib/fvf/sync';
import { key } from '../lib/fvf/text';

const root = process.cwd();
const statePath = path.join(root, 'data', 'fvf', 'state.json');
const parsedPath = process.argv[2];
const write = process.argv.includes('--write');
if (!parsedPath) { console.error('Falta parsed-jornadas.json'); process.exit(1); }

// Grupos validados contra la clasificación (parse2.mjs → MISS:0 en los 17 grupos
// con equipos activos; en 24153433 el único "miss" es ZALLA "A", retirado y anulado
// en la clasificación —sus rivales conservan el resultado real, que sí cuadra—).
const OK_GROUPS = new Set([
  '24106729', '24109531', '24153119', '24153433', '24187141', '24187373',
  '24188571', '24947243', '24948164', '25044021', '25097876', '25099367',
  '25133647', '25193094', '25195768', '25215072', '25215075', '25215111',
]);

const state = JSON.parse(readFileSync(statePath, 'utf8')) as SyncState;
const parsed = JSON.parse(readFileSync(parsedPath, 'utf8')) as Record<string, { file: string; matches: { round: number; date: string; home: string; away: string; s1: number; s2: number }[] }>;
const teams = Object.values(state.teams);
const weekMatches = Object.values(state.weekMatches);

const leagueMatches = (state.leagueMatches ??= {});
state.leagueWeeks ??= {};

let total = 0, retuertoRows = 0;
const summary: string[] = [];
// elimina entradas sintéticas previas de estos grupos (idempotente)
for (const id of Object.keys(leagueMatches)) {
  if (id.startsWith('L') && OK_GROUPS.has(leagueMatches[id].groupCode)) delete leagueMatches[id];
}

for (const groupCode of OK_GROUPS) {
  const data = parsed[groupCode];
  if (!data) { summary.push(`${groupCode}: SIN DATOS en parsed-jornadas`); continue; }
  const team = teams.find(t => t.groupCode === groupCode);
  if (!team) { summary.push(`${groupCode}: sin equipo`); continue; }
  const competition = team.competition ?? '';
  const group = team.group ?? '';
  const fvfKey = key(team.fvfName ?? '');
  // weekMatches de este grupo, por ronda (para usar el marcador real del Retuerto)
  const wmByRound = new Map<number, WeekMatch>();
  for (const m of weekMatches) if (m.competition === competition && m.group === group) wmByRound.set(m.round, m);

  let n = 0;
  data.matches.forEach((m, i) => {
    const isRetuerto = key(m.home) === fvfKey || key(m.away) === fvfKey;
    let actaId = `L${groupCode}-${m.round}-${i}`;
    let date = m.date, time = '', home = m.home, away = m.away;
    let score = { home: m.s1, away: m.s2 };
    if (isRetuerto) {
      const wm = wmByRound.get(m.round);
      if (wm) {
        // marcador y fecha autoritativos (en claro) + actaId real → enlaza con la ficha
        actaId = wm.actaId; date = wm.date; time = wm.time ?? '';
        home = wm.home; away = wm.away;
        if (wm.score) score = wm.score;
        retuertoRows++;
      }
    }
    leagueMatches[actaId] = {
      actaId, date, competition, group, home, away, venue: '', time,
      round: m.round, score, resultText: `${score.home} - ${score.away}`, groupCode,
    };
    n++; total++;
  });
  summary.push(`${groupCode} (${team.label}): ${n} partidos`);
}

console.log('=== jornadas importadas ===');
for (const s of summary) console.log(' ', s);
console.log(`\ntotal partidos: ${total} · filas del Retuerto con marcador real: ${retuertoRows}`);
if (write) {
  state.updatedAt = new Date().toISOString();
  writeFileSync(statePath, JSON.stringify(state, null, 1) + '\n');
  console.log(`\nEscrito ${statePath} · leagueMatches ahora: ${Object.keys(leagueMatches).length}`);
} else {
  console.log('\n(dry-run; usa --write para guardar)');
}
