/** Examen del pronóstico de liga con distintos pesos de la previa: npx tsx scripts/backtest-forecast.ts */
import { readFileSync } from 'node:fs';
import { activeRows, calendarOf, check, playedIn, remaining } from '../lib/forecast';
import type { SportsData } from '../lib/models';

const data = JSON.parse(readFileSync('data/fvf/season.json', 'utf8')) as SportsData;
const groups = data.teams.map(team => {
  const clubs = activeRows(data.tables.find(table => table.competitionId === team.competitionId)!.rows).map(row => row.club);
  return { team, clubs, played: playedIn(data.results ?? [], team.competitionId, clubs) };
});
const sets = { todos: groups, 'aficionado a infantil': groups.filter(group => !['alevin', 'benjamin'].includes(group.team.categoryId)) };
for (const [name, list] of Object.entries(sets)) for (const prior of [2, 4, 6, 8, 12, 16, 24]) {
  const { matches, hits, homeHits, logLoss, baseline, bins } = check(list.map(group => group.played), prior);
  console.log(name, 'previa', prior, 'partidos', matches, 'aciertos', (hits / matches).toFixed(3), 'local', (homeHits / matches).toFixed(3), 'error', logLoss.toFixed(4), 'base', baseline.toFixed(4),
    bins.map(bin => `${bin.predicted.toFixed(2)}→${bin.observed.toFixed(2)} (${bin.count})`).join('  '));
}
for (const { team, clubs, played } of groups) {
  const calendar = calendarOf(data.matches.filter(match => match.teamId === team.id));
  const own = data.matches.find(match => match.teamId === team.id)!, club = own.clubSide === 'home' ? own.home : own.away;
  const left = remaining(clubs, played, calendar);
  console.log(team.id, 'quedan', left.length, 'del club', left.filter(match => match.home === club || match.away === club).length,
    'en calendario', data.matches.filter(match => match.teamId === team.id && !match.score && clubs.includes(match.home) && clubs.includes(match.away)).length);
}
