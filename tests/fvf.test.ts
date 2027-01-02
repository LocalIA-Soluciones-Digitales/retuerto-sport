import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  parseClubTeams, parseJsArray, parseMatchSheet, parseScorers, parseStandings, parseTeamPage, parseWeekMatches,
} from '../lib/fvf/parsers';
import { aggregatePlayers, clubSheetFrom } from '../lib/fvf/players';
import { buildSportsData, emptyState, hoursSinceOk, pendingWork, seasonWindows, syncLeagues, updateHealth, type FvfConfig, type SyncContext, pendingLeagueWeeks } from '../lib/fvf/sync';
import type { FvfClient } from '../lib/fvf/client';
import { staleHours } from '../lib/freshness';
import { categorize, nameTeams } from '../lib/fvf/teams';
import { decodeLatin, madridIso, personName, teamTitle } from '../lib/fvf/text';

const fixture = (name: string) => decodeLatin(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const config: FvfConfig = JSON.parse(readFileSync(new URL('../config/fvf.json', import.meta.url), 'utf8'));

test('lee los equipos del club', () => {
  const teams = parseClubTeams(fixture('equipos_exe.html'));
  assert.equal(teams.length, 18);
  assert.deepEqual(teams[0], { teamCode: '13678', label: '1A - RETUERTO', prefix: '1A', fvfName: 'RETUERTO' });
  assert.equal(teams.find(team => team.teamCode === '25039088')?.fvfName, 'SD RETUERTO SPORT 2016 A');
});

test('lee los arrays de los endpoints _Exec', () => {
  const groups = parseJsArray('<script>var grupos=new Array("0","-- Hautatu --","24106729","GRUPO 1","24106865","GRUPO 2");</script>', 'grupos');
  assert.deepEqual(groups, [{ code: '24106729', name: 'GRUPO 1' }, { code: '24106865', name: 'GRUPO 2' }]);
});

test('lee los horarios semanales con marcador y acta', () => {
  const rows = parseWeekMatches(fixture('semana.html'));
  assert.equal(rows.length, 21);
  const loiu = rows.find(row => row.actaId === '10056147');
  assert.deepEqual(loiu && { ...loiu }, {
    actaId: '10056147', date: '19-12-2026', time: '18:00', competition: 'PRIMERA DIVISIÓN 1A / LEHENENGO MAILA', group: 'GRUPO 1',
    home: 'RETUERTO', away: 'LOIU', venue: 'IBARRETA', round: 14, score: { home: 2, away: 2 }, resultText: '2 - 2',
  });
  assert.equal(rows.find(row => row.actaId === '10103303')?.group, 'GRUPO 15');
});

test('lee la clasificación detallada', () => {
  const rows = parseStandings(fixture('clasif.html'));
  assert.equal(rows.length, 18);
  const retuerto = rows.find(row => row.teamCode === '13678');
  assert.deepEqual(retuerto, {
    position: 6, name: 'RETUERTO', teamCode: '13678', points: 25, played: 14, won: 7, drawn: 4, lost: 3, for: 32, against: 18,
    form: ['D', 'L', 'W', 'D', 'D'],
  });
  for (const row of rows) assert.equal(row.points >= row.won * 3, true);
});

test('lee la tabla de goleadores', () => {
  const rows = parseScorers(fixture('goleadores.html'));
  assert.ok(rows.length > 100);
  assert.deepEqual(rows[2], { name: 'APELLIDO49 FICTICIO, NOMBRE49', club: 'UNION SPORT', group: 'GRUPO 1', played: 12, goals: 8, penalties: 1 });
  assert.equal(rows.filter(row => row.club === 'RETUERTO').length, 11);
});

test('lee la ficha de equipo con el calendario completo', () => {
  const page = parseTeamPage(fixture('equipo.html'));
  assert.equal(page.name, 'RETUERTO');
  assert.equal(page.group, 'GRUPO 1');
  assert.equal(page.fixtures.length, 34);
  assert.deepEqual(page.fixtures[1], { round: 2, home: 'ARRONTEGI', away: 'RETUERTO', date: '26-09-2026', time: '17:30', score: { home: 1, away: 4 } });
  assert.equal(page.fixtures[20].score, null);
});

test('lee el acta: alineaciones, cambios, tarjetas y goles', () => {
  const sheet = parseMatchSheet(fixture('acta.html'), '10056138');
  assert.equal(sheet.home.name, 'GALLARTA');
  assert.equal(sheet.away.name, 'RETUERTO');
  assert.equal(sheet.away.starters.length, 11);
  assert.equal(sheet.away.bench.length, 8);
  assert.deepEqual(sheet.away.starters[0], { id: '900020', number: 1, name: 'APELLIDO28 FICTICIO, NOMBRE28' });
  assert.deepEqual(sheet.away.subs[0], { inName: 'APELLIDO7 FICTICIO, NOMBRE7', outName: 'APELLIDO33 FICTICIO, NOMBRE33', minute: 46 });
  assert.equal(sheet.away.cards.length, 3);
  assert.deepEqual(sheet.goals.map(goal => [goal.minute, goal.type]), [[13, 'normal'], [31, 'penalty'], [40, 'normal'], [56, 'normal']]);
});

test('agrega estadísticas de jugador solo con el lado del Retuerto', () => {
  const club = clubSheetFrom(parseMatchSheet(fixture('acta.html'), '10056138'), 'away', '13678');
  assert.equal(club.goals.length, 2, 'solo goles de jugadores del Retuerto');
  assert.ok(!JSON.stringify(club).includes('APELLIDO8 FICTICIO'), 'no guarda jugadores rivales');
  const stats = aggregatePlayers('primer-equipo', [club], 90);
  const izan = stats.find(player => player.name === 'Nombre5 Apellido5 Ficticio');
  assert.deepEqual(izan?.appearances, [{ matchId: '10056138', started: true, minutes: 82, goals: 1, goalMinutes: [31], yellow: 1, red: 0 }]);
  assert.equal(izan?.number, 4);
  const { appearances: _a, number: _n, ...totals } = izan!;
  void _a; void _n;
  assert.deepEqual(totals, {
    teamId: 'primer-equipo', playerId: '900023', name: 'Nombre5 Apellido5 Ficticio',
    called: 1, starts: 1, subIn: 0, minutes: 82, goals: 1, penaltyGoals: 1, ownGoals: 0, yellow: 1, red: 0,
  });
  const ibai = stats.find(player => player.name === 'Nombre7 Apellido7 Ficticio');
  assert.equal(ibai?.minutes, 44);
  assert.equal(ibai?.subIn, 1);
  assert.equal(stats.find(player => player.name === 'Nombre44 Apellido44 Ficticio')?.minutes, 0);
});

test('clasifica y nombra los equipos de la cantera', () => {
  const teams = parseClubTeams(fixture('equipos_exe.html')).map(team => ({ ...team, categoryId: categorize(team.prefix) }));
  assert.deepEqual(teams.map(team => team.categoryId), [
    'senior', 'senior', 'juvenil', 'juvenil', 'cadete', 'cadete', 'cadete', 'infantil', 'infantil', 'infantil', 'infantil',
    'alevin', 'alevin', 'alevin', 'alevin', 'benjamin', 'benjamin', 'benjamin',
  ]);
  const names = nameTeams(teams, config.clubNames, config.teams);
  assert.deepEqual([...names.values()].map(item => item.name), [
    'Primer equipo', 'Aficionado B', 'Juvenil A', 'Juvenil B', 'Cadete A', 'Cadete B', 'Cadete C', 'Infantil Honor', 'Infantil Txiki',
    'Infantil 2013 B', 'Infantil 2014 B', 'Alevín 2015 A', 'Alevín 2016 A', 'Alevín 2016 B', 'Alevín 2015 B',
    'Benjamín 2018', 'Benjamín 2017 A', 'Benjamín 2017 B',
  ]);
  assert.equal(names.get('25039088')?.slug, 'alevin-2016-a');
});

test('convierte fechas a Europe/Madrid con horario de verano e invierno', () => {
  assert.deepEqual(madridIso('19-12-2026', '18:00'), { iso: '2026-12-19T18:00:00+01:00', timeTbd: false });
  assert.deepEqual(madridIso('20-09-2026', '11:30'), { iso: '2026-09-20T11:30:00+02:00', timeTbd: false });
  assert.deepEqual(madridIso('10-01-2027', ''), { iso: '2027-01-10T12:00:00+01:00', timeTbd: true });
  assert.equal(personName('LAS HERAS DE LA FUENTE, ANA'), 'Ana Las Heras de la Fuente');
  assert.equal(teamTitle('RETUERTO "B"'), 'Retuerto "B"');
});

test('divide la temporada en ventanas de 7 días', () => {
  const windows = seasonWindows('2026-08-24', '2026-09-13');
  assert.deepEqual(windows, [
    { start: '2026-08-24', end: '2026-08-30' }, { start: '2026-08-31', end: '2026-09-06' }, { start: '2026-09-07', end: '2026-09-13' },
  ]);
});

test('construye los datos de la web a partir del estado', () => {
  const state = emptyState('22');
  for (const team of parseClubTeams(fixture('equipos_exe.html'))) state.teams[team.teamCode] = team;
  Object.assign(state.teams['13678'], { competition: 'PRIMERA DIVISIÓN 1A / LEHENENGO MAILA', group: 'GRUPO 1', competitionCode: '24058475', groupCode: '24106729' });
  for (const row of parseWeekMatches(fixture('semana.html'))) state.weekMatches[row.actaId] = row;
  state.teamPages['13678'] = parseTeamPage(fixture('equipo.html'));
  state.standings['24106729'] = parseStandings(fixture('clasif.html'));
  state.scorers['24106729'] = parseScorers(fixture('goleadores.html')).filter((row, index) => index < 10 || row.club === 'RETUERTO');
  state.sheets['10056138'] = clubSheetFrom(parseMatchSheet(fixture('acta.html'), '10056138'), 'away', '13678');
  state.updatedAt = '2026-12-26T10:00:00.000Z';

  const data = buildSportsData({ ...config, playerStatsCategories: ['senior'] }, state, [], new Date('2026-12-26T10:00:00Z'));
  const first = data.teams.find(team => team.id === 'primer-equipo');
  assert.equal(first?.playerStats, true);
  assert.equal(data.teams.find(team => team.id === 'alevin-2016-a')?.playerStats, false);
  assert.equal(data.competitions.find(c => c.id === '24106729')?.name, 'Primera División 1A');

  const own = data.matches.filter(match => match.teamId === 'primer-equipo');
  assert.equal(own.length, 34);
  const loiu = own.find(match => match.round === 14);
  assert.equal(loiu?.status, 'finished');
  assert.equal(loiu?.venue, 'Ibarreta');
  assert.equal(loiu?.externalId, '10056147');
  assert.deepEqual(loiu?.score, { home: 2, away: 2 });
  assert.equal(own.find(match => match.round === 16)?.timeTbd, true);
  assert.equal(own.find(match => match.round === 15)?.status, 'scheduled');

  // Partidos de equipos sin grupo resuelto, desde la consulta de horarios.
  assert.ok(data.matches.some(match => match.teamId === 'alevin-2016-a' && match.externalId === '10096519'));
  // RETUERTO "B" juega en aficionados, juveniles y cadetes: se asigna por competición.
  assert.ok(data.matches.some(match => match.teamId === 'aficionado-b' && match.externalId === '10056744'));
  assert.ok(data.matches.some(match => match.teamId === 'juvenil-b' && match.externalId === '10058084'));
  assert.equal(data.competitions.find(c => c.id === 'sin-grupo-1807894')?.name, 'Segunda División 2A');
  assert.equal(data.tables[0].rows.find(row => row.teamId === 'primer-equipo')?.position, 6);
  assert.equal(data.scorers.filter(scorer => scorer.teamId === 'primer-equipo').length, 11);
  // Aunque el estado guarde goleadores de otros clubes (versiones antiguas), no se publican.
  assert.ok(data.scorers.every(scorer => scorer.teamId));
  assert.equal(data.players.length, 19);
});

test('la configuración publica estadísticas individuales de todas las categorías', () => {
  // Decisión del club: también la cantera. Publicar datos de menores exige el consentimiento de las familias.
  assert.deepEqual(config.playerStatsCategories, ['senior', 'juvenil', 'cadete', 'infantil', 'alevin', 'benjamin']);
});

test('lleva la cuenta de fallos y de la última sincronización correcta', () => {
  const state = emptyState('22');
  state.updatedAt = '2026-12-20T10:00:00.000Z';
  const t1 = new Date('2026-12-26T10:00:00.000Z');
  // Sin historial: parte de la última actualización conocida.
  let health = updateHealth(state, false, 'La federación no ha respondido', t1);
  assert.deepEqual(health, { lastOk: '2026-12-20T10:00:00.000Z', failures: 1, lastError: 'La federación no ha respondido' });
  assert.equal(state.updatedAt, '2026-12-20T10:00:00.000Z');
  health = updateHealth(state, false, undefined, new Date('2026-12-26T13:00:00.000Z'));
  assert.equal(health.failures, 2);
  assert.equal(hoursSinceOk(health, new Date('2026-12-26T13:00:00.000Z')), 147);
  health = updateHealth(state, true, undefined, new Date('2026-12-26T16:00:00.000Z'));
  assert.deepEqual(health, { lastOk: '2026-12-26T16:00:00.000Z', failures: 0 });
  assert.equal(state.updatedAt, '2026-12-26T16:00:00.000Z');
  assert.equal(hoursSinceOk(undefined, t1), Infinity);
});

test('la web avisa solo si los datos llevan más de 36 horas sin actualizarse', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const sync = { source: 'fvf' as const, seasonId: '2026-27', warnings: [], updatedAt: '2026-12-25T12:00:00.000Z' };
  assert.equal(staleHours(sync, now), null);
  assert.equal(staleHours({ ...sync, updatedAt: '2026-12-24T10:00:00.000Z' }, now), 50);
  assert.equal(staleHours({ ...sync, source: 'demo', updatedAt: '2020-01-01T00:00:00.000Z' }, now), null);
});

test('cuenta el trabajo pendiente de la carga inicial', () => {
  const state = emptyState('22');
  state.teams['1'] = { teamCode: '1', label: 'HC - RETUERTO', prefix: 'HC', fvfName: 'RETUERTO' } as never;
  const now = new Date('2026-09-20T12:00:00Z');
  const before = pendingWork(config, state, now);
  assert.equal(before.groups, 1);
  assert.ok(before.weeks >= 2);
  assert.equal(before.total, before.groups + before.weeks + before.teams + before.sheets);
  for (const window of seasonWindows(config.season.start, config.season.end)) state.windows[window.start] = now.toISOString();
  state.teams['1'].groupCode = 'G';
  const after = pendingWork(config, state, now);
  assert.equal(after.groups, 0);
  assert.equal(after.weeks, 0);
  assert.equal(after.teams, 1);
});

test('descarga las jornadas completas de los grupos del club y las publica', async () => {
  const state = emptyState('22');
  for (const team of parseClubTeams(fixture('equipos_exe.html'))) state.teams[team.teamCode] = team;
  Object.assign(state.teams['13678'], { competition: 'PRIMERA DIVISIÓN 1A / LEHENENGO MAILA', group: 'GRUPO 1', competitionCode: '24058475', groupCode: '24106729' });
  state.teamPages['13678'] = parseTeamPage(fixture('equipo.html'));
  const now = new Date('2026-12-26T10:00:00Z');
  const pending = pendingWork(config, state, now).leagues;
  assert.ok(pending > 0, 'hay semanas de liga por consultar');
  // Además de las pasadas, como mucho dos semanas próximas por ejecución (no cuentan como trabajo pendiente).
  const future = Math.min(2, pendingLeagueWeeks(config, state, now, true).length);
  assert.equal(future, 2);

  const paths: string[] = [];
  const client = { requests: 0, get: async (path: string) => { paths.push(path); return fixture('semana.html'); } } as unknown as FvfClient;
  const ctx: SyncContext = { client, config, state, now, log: () => {}, warnings: [] };
  await syncLeagues(ctx);
  assert.equal(paths.length, pending + future);
  assert.ok(paths.every(path => path.includes('Sch_CodCompeticion=24058475') && !path.includes('Club=')));
  // Solo se guardan los partidos del grupo del club (la consulta de ejemplo trae también otras competiciones).
  const kept = Object.values(state.leagueMatches ?? {});
  assert.ok(kept.length > 0);
  assert.ok(kept.every(row => row.groupCode === '24106729' && row.group === 'GRUPO 1' && row.competition.startsWith('PRIMERA DIVISI')));
  assert.equal(pendingWork(config, state, now).leagues, 0, 'las semanas consultadas no se repiten');

  const data = buildSportsData(config, state, [], now);
  const results = data.results ?? [];
  assert.equal(results.length, kept.length);
  const own = results.find(result => result.id === '10056147');
  assert.equal(own?.teamId, 'primer-equipo');
  assert.deepEqual(own?.score, { home: 2, away: 2 });
});

test('si la federación cambia el día de un partido, manda el horario semanal y no la ficha del equipo', () => {
  const state = emptyState('22');
  const game = { round: 13, home: 'BASURTO "A"', away: 'RETUERTO "C"', score: null };
  const comp = { competition: 'PRIMERA DIVISIÓN 1C / LEHEN MAILA', group: 'GRUPO 1' };
  state.teams['13683'] = { teamCode: '13683', label: '1C - RETUERTO "C"', prefix: '1C', fvfName: 'RETUERTO "C"', ...comp, competitionCode: '1', groupCode: '2' };
  state.teamPages['13683'] = { name: 'RETUERTO "C"', ...comp, fixtures: [{ ...game, date: '03-01-2027', time: '18:00' }] } as (typeof state.teamPages)[string];
  state.weekMatches['1'] = { ...game, ...comp, actaId: '1', date: '02-01-2027', time: '18:00', venue: 'IPARRALDE', resultText: '' };
  const dateAt = (now: string) => buildSportsData(config, state, [], new Date(now)).matches[0].date;
  assert.equal(dateAt('2027-01-02T10:00:00Z'), '2027-01-02T18:00:00+01:00');
  // Fuera de las semanas que se releen siempre, vale la ficha.
  assert.equal(dateAt('2026-11-01T10:00:00Z'), '2027-01-03T18:00:00+01:00');
});
