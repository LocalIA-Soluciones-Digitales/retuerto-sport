import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineupFrom, shortName } from '../lib/fvf/players';
import { leagueMatchLinks, formation, isDetailed, sideNumbers, sidesOf, timelineOf } from '../lib/match-detail';
import type { Match } from '../lib/models';

const sheet = {
  actaId: '900', teamCode: '1',
  players: [
    { id: '1', number: 1, name: 'PORTERO UNO, ANE', starter: true },
    ...Array.from({ length: 10 }, (_, i) => ({ id: String(i + 2), number: i + 2, name: `JUGADOR ${i + 2}, IKER`, starter: true })),
    { id: '20', number: 20, name: 'SUPLENTE VEINTE, JON', starter: false },
  ],
  subs: [{ inName: 'SUPLENTE VEINTE, JON', outName: 'JUGADOR 9, IKER', minute: 60 }],
  cards: [{ name: 'JUGADOR 4, IKER', minute: 30, color: 'yellow' as const }],
  goals: [{ name: 'SUPLENTE VEINTE, JON', minute: 75, type: 'penalty' as const }, { name: 'JUGADOR 9, IKER', minute: 10, type: 'normal' as const }],
  rival: {
    players: [{ number: 1, starter: true }, { number: 9, starter: true }, { number: 14, starter: false }],
    subs: [{ inNumber: 14, outNumber: 9, minute: 70 }],
    cards: [{ number: 9, minute: 20, color: 'yellow' as const }],
    goals: [{ number: 9, minute: 50, type: 'normal' as const }, { number: 1, minute: 80, type: 'own' as const }],
  },
};
const match: Match = {
  id: '900', teamId: 't', competitionId: 'c', round: 1, date: null, home: 'Retuerto', away: 'Rival', clubSide: 'home', venue: '',
  status: 'finished', score: { home: 3, away: 1 }, externalId: '900', source: 'test', updatedAt: '', confirmation: 'confirmed',
};

test('nombre corto con partículas', () => {
  assert.equal(shortName('RODRIGUEZ HERRERA, JULEN'), 'Julen Rodriguez');
  assert.equal(shortName('DE LA FUENTE GIL, ANA'), 'Ana De la Fuente');
});

test('acta: cambios, tarjetas, goles y cronología', () => {
  const lineup = lineupFrom('t', sheet);
  const sub = lineup.players.find(p => p.playerId === '20')!;
  assert.equal(sub.in, 60);
  assert.equal(lineup.players.find(p => p.playerId === '9')!.out, 60);
  const events = timelineOf(match, lineup);
  assert.deepEqual(events.map(e => `${e.side}:${e.kind}${e.minute}`), ['home:goal10', 'away:card20', 'home:card30', 'away:goal50', 'home:sub60', 'away:sub70', 'home:goal75', 'home:goal80']);
  // El acta cuadra con el 3-1: marcador tras cada gol; el gol en propia puerta del rival suma para el Retuerto.
  assert.deepEqual(events.filter(e => e.score).map(e => e.score), [[1, 0], [1, 1], [2, 1], [3, 1]]);
  assert.equal(events[1].who, 'Dorsal 9', 'del rival solo el dorsal');
  const { home, away } = sidesOf(match, lineup);
  assert.deepEqual(sideNumbers(home, 3, 1), { goals: 3, yellow: 1, red: 0, subs: 1, used: 12, called: 12 });
  assert.deepEqual(sideNumbers(away, 1, 1), { goals: 1, yellow: 1, red: 0, subs: 1, used: 3, called: 3 });
  assert.ok(isDetailed(lineup));
});

test('formación orientativa por dorsales', () => {
  const lineup = lineupFrom('t', sheet);
  const { keeper, shape } = formation(lineup.players.filter(p => p.starter));
  assert.equal(keeper?.number, 1);
  assert.equal(shape, '4-4-2');
});

test('los cambios enlazan al jugador que entra y al que sale, solo cuando tienen ficha', () => {
  const lineup = lineupFrom('t', sheet);
  const event = timelineOf(match, lineup, new Set(['20', '9'])).find(e => e.side === 'home' && e.kind === 'sub')!;
  assert.equal(event.href, '/jugadores/20');
  assert.equal(event.outHref, '/jugadores/9');
  const limited = timelineOf(match, lineup, new Set(['20'])).find(e => e.side === 'home' && e.kind === 'sub')!;
  assert.equal(limited.href, '/jugadores/20');
  assert.equal(limited.outHref, undefined);
  const rival = timelineOf(match, lineup, new Set(['20', '9'])).find(e => e.side === 'away' && e.kind === 'sub')!;
  assert.equal(rival.href, undefined);
  assert.equal(rival.outHref, undefined);
});

test('jornadas: solo los partidos del club enlazan a fichas reales', () => {
  const result = { ...match };
  assert.deepEqual(leagueMatchLinks([result], [match]), { '900': '/partidos/900' });
  assert.deepEqual(leagueMatchLinks([{ ...result, id: 'synthetic' }], [match]), { synthetic: '/partidos/900' });
  assert.deepEqual(leagueMatchLinks([{ ...result, teamId: undefined }], [match]), {});
  assert.deepEqual(leagueMatchLinks([{ ...result, away: 'Otro' }], [match]), {});
  assert.deepEqual(leagueMatchLinks([{ ...result, id: 'synthetic' }], [match, { ...match, id: '901' }]), {});
});
