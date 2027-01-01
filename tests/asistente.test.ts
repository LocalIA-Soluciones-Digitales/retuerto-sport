import assert from 'node:assert/strict';
import test from 'node:test';
import { leerFecha, responder } from '../lib/asistente';
import { AYUDA, completar } from '../lib/asistente-ayuda';
import type { ClubData, Match, PlayerStat, Team } from '../lib/models';

// Jueves 7 de enero de 2027.
const ahora = Date.parse('2027-01-07T12:00:00+01:00');
const equipo = (id: string, name: string, categoryId: Team['categoryId']): Team => ({ id, name, fvfName: name, categoryId, competitionId: `c-${id}`, playerStats: true });
const teams = [equipo('primer-equipo', 'Primer equipo', 'senior'), equipo('cadete-a', 'Cadete A', 'cadete'), equipo('cadete-b', 'Cadete B', 'cadete'), equipo('alevin-2016-a', 'Alevín 2016 A', 'alevin'), equipo('benjamin-2018', 'Benjamín 2018', 'benjamin')];
const partido = (id: string, teamId: string, date: string, away: string, score?: Match['score']): Match => ({
  id, teamId, competitionId: `c-${teamId}`, round: 1, date, home: 'Retuerto', away, clubSide: 'home', venue: 'Ibarreta',
  status: score ? 'finished' : 'scheduled', score, source: 'test', updatedAt: date, confirmation: 'confirmed',
});
const stat = (playerId: string, name: string, teamId: string, goals: number): PlayerStat => ({ teamId, playerId, name, goals, called: 5, starts: 4, subIn: 1, minutes: 300, penaltyGoals: 0, ownGoals: 0, yellow: 1, red: 0, appearances: [] });
const datos: Pick<ClubData, 'teams' | 'matches' | 'players' | 'tables' | 'competitions' | 'categories'> = {
  teams, competitions: [],
  categories: [{ id: 'senior', name: 'Aficionados', order: 0 }, { id: 'cadete', name: 'Cadetes', order: 2 }, { id: 'alevin', name: 'Alevines', order: 4 }, { id: 'benjamin', name: 'Benjamines', order: 5 }],
  matches: [
    partido('m1', 'cadete-a', '2026-12-19T11:00:00+01:00', 'Lekeitio', { home: 3, away: 1 }),
    partido('m2', 'cadete-a', '2027-01-09T10:45:00+01:00', 'Zuazo'),
    partido('m3', 'cadete-b', '2027-01-10T12:00:00+01:00', 'Danok Bat'),
    partido('m4', 'cadete-b', '2026-12-20T12:00:00+01:00', 'Loiu', { home: 0, away: 2 }),
  ],
  players: [stat('1', 'Julen Pérez Ruiz', 'cadete-a', 4), stat('2', 'Julen Soto Gil', 'cadete-b', 1), stat('3', 'Iñigo Lage Epalza', 'cadete-b', 7), stat('5', 'Jon Cuesta Vega', 'cadete-a', 2), stat('4', 'Hugo Sanz Mena', 'benjamin-2018', 0)],
  tables: [{ competitionId: 'c-cadete-a', rows: [{ position: 2, club: 'Retuerto', teamId: 'cadete-a', played: 1, won: 1, drawn: 0, lost: 0, for: 3, against: 1, points: 3 }] }],
};
const di = (q: string, extra: Parameters<typeof responder>[2] = {}) => responder(q, datos, { ahora, ...extra });

test('próximo partido de un equipo, también con erratas', () => {
  for (const q of ['¿Cuándo juega el cadete A?', 'proximo partdio del cadete a']) {
    assert.match(di(q).texto, /Cadete A juega el sábado 9 de enero a las 10:45, en casa contra Zuazo/);
  }
});
test('«a qué hora» no se confunde con el equipo A', () => {
  assert.equal(di('¿a qué hora juega el cadete?').lineas?.length, 2);
  assert.equal(di('¿el cadete a qué hora juega?').lineas?.length, 2);
});
test('resultado y conversación encadenada', () => {
  const r = di('¿cómo quedó el cadete A?');
  assert.match(r.texto, /Retuerto 3 - 1 Lekeitio\. Victoria/);
  const b = di('¿y el cadete B?', { contexto: r.contexto });
  assert.match(b.texto, /0 - 2 Loiu\. Derrota/);
  assert.match(di('¿y en la clasificación?', { contexto: r.contexto }).texto, /Cadete A va 2\.º/);
});
test('goles por nombre, sin tildes; con varios candidatos pregunta', () => {
  assert.match(di('cuantos goles ha metido inigo lage').texto, /Iñigo Lage Epalza \(Cadete B\) lleva 7 goles en 5 partidos/);
  const varios = di('goles de Julen');
  assert.equal(varios.sugerencias?.length, 2);
  assert.match(di(varios.sugerencias![1].pregunta, { jugador: varios.sugerencias![1].jugador }).texto, /Julen Soto Gil/);
  assert.match(di('goles de Julen del cadete A').texto, /Julen Pérez/);
});
test('un apellido que también es una palabra corriente («Cuesta») sigue siendo un jugador', () => {
  assert.match(di('¿Cuántos goles lleva Jon Cuesta Vega?').texto, /lleva 2 goles/);
  assert.match(di('¿cuánto cuesta la cuota?').texto, /Pagos/);
});
test('no inventa: jugador desconocido, benjamines sin goleadores y preguntas ajenas', () => {
  assert.match(di('goles de Messi').texto, /No encuentro a nadie/);
  assert.match(di('cuántos goles lleva Hugo Sanz').texto, /no publica quién marca/);
  assert.match(di('capital de Francia').texto, /Eso no lo sé/);
});
test('el equipo favorito se usa cuando no se dice ninguno', () => {
  assert.match(di('¿cuándo es el próximo partido?', { favorito: 'cadete-b' }).texto, /Cadete B juega/);
});
test('fisio: se entiende el día y no se contesta nada sin pasar por la sesión', () => {
  const r = di('¿tiene libre el fisio el viernes?');
  assert.equal(r.texto, '');
  assert.deepEqual([r.fisio?.dia, r.fisio?.citas], ['2027-01-08', false]);
  assert.equal(di('¿y el lunes?', { contexto: r.contexto }).fisio?.dia, '2027-01-11');
  assert.equal(di('¿cuándo tengo cita con el fisio?').fisio?.citas, true);
});
test('preguntas frecuentes', () => {
  assert.equal(di('¿cómo instalo la app?').instalar, true);
  assert.match(di('horario de entrenamiento del cadete A').texto, /no están publicados/);
  assert.equal(di('quiero hacerme socio').enlaces?.[0].href, '/mi-club/socio');
  assert.ok(di('teléfono del club').enlaces?.some(e => e.href.startsWith('tel:')));
});
test('fechas', () => {
  const dia = (q: string, pasado = false) => leerFecha(q, ahora, pasado);
  assert.equal(dia('manana')?.desde, '2027-01-08');
  assert.equal(dia('pasado manana')?.desde, '2027-01-09');
  assert.equal(dia('por la manana'), null);
  assert.deepEqual(dia('este finde'), { desde: '2027-01-09', hasta: '2027-01-10' });
  assert.deepEqual(dia('el finde pasado', true), { desde: '2027-01-02', hasta: '2027-01-03' });
  assert.equal(dia('el sabado', true)?.desde, '2027-01-02');
  assert.equal(dia('el 15 de enero')?.desde, '2027-01-15');
  assert.equal(dia('20/12', true)?.desde, '2026-12-20');
  assert.equal(dia('el 31 de febrero'), null);
});
test('equipo que no existe: lo dice y ofrece los que hay con la misma pregunta', () => {
  const r = di('quiero saber el alevin b como quedo el sabado 19 de diciembre');
  assert.match(r.texto, /no hay ningún equipo «Alevin B»/);
  assert.match(r.sugerencias![0].pregunta, /Alevín 2016 A como quedo el sabado 19 de diciembre/);
});
test('resultado de un día: enlaza al partido; si no jugó, enseña los más cercanos', () => {
  const r = di('quiero saber el cadete a como quedo el sabado 19 de diciembre');
  assert.match(r.texto, /Retuerto 3 - 1 Lekeitio/);
  assert.equal(r.enlaces?.[0].href, '/partidos/m1');
  const otro = di('como quedo el cadete a el 26 de diciembre');
  assert.match(otro.texto, /no jugó/);
  assert.equal(otro.lineas?.[0].href, '/partidos/m1');
});
test('quién marcó en el partido que se acaba de enseñar', () => {
  const conActa = { ...datos, lineups: [{ matchId: 'm1', teamId: 'cadete-a', subs: [], players: [{ playerId: '1', name: 'Julen Pérez Ruiz', short: 'Julen', starter: true, goals: [{ minute: 12, type: 'normal' as const }], cards: [] }] }] };
  const r = responder('como quedo el cadete a', conActa, { ahora });
  const g = responder('¿Quién marcó en ese partido?', conActa, { ahora, contexto: r.contexto });
  assert.deepEqual(g.lineas?.map(l => [l.titulo, l.detalle]), [['Julen Pérez Ruiz', 'minuto 12']]);
});
test('estadísticas de equipo y rankings', () => {
  assert.match(di('estadisticas del cadete a').texto, /1 victoria/);
  assert.match(di('cuantos partidos ha ganado el cadete a').texto, /1 victoria/);
  assert.match(di('quien ha jugado mas minutos').texto, /Más minutos/);
});
test('fechas con erratas, día equivocado y conversación que recuerda el equipo', () => {
  const extra = { ...datos, matches: [...datos.matches, partido('m5', 'cadete-a', '2026-12-06T11:00:00+01:00', 'Astrabuduako', { home: 1, away: 1 })] };
  const p = (q: string, contexto = {}) => responder(q, extra, { ahora, contexto });
  const a = p('como quedo el cadete a el fin de semana del 5 e dcieimbre?');
  assert.match(a.texto, /domingo 6 de diciembre: Retuerto 1 - 1 Astrabuduako/);
  const b = p('del 5 de diciembre, no dle 26', a.contexto);
  assert.match(b.texto, /Cadete A no jugó el sábado 5 de diciembre, sino el domingo 6 de diciembre/);
  assert.match(p('y el 6 de dieimebre?', b.contexto).texto, /Cadete A, domingo 6 de diciembre/);
  assert.match(p('resutlado del cadte a el 5 dic').texto, /sino el domingo 6/);
});
test('un partido futuro que no es el día preguntado', () => {
  assert.match(di('juega el cadete a el 10 de enero?').texto, /no juega el domingo 10 de enero, sino el sábado 9 de enero a las 10:45/);
});
test('formas de preguntar', () => {
  assert.match(di('contra quien juega el cadete a').texto, /contra Zuazo/);
  assert.match(di('contra quien juega ahora?', { contexto: { tema: 'resultado', equipo: 'cadete-a' } }).texto, /Cadete A juega/);
  assert.match(di('va primero el cadete a?').texto, /va 2\.º/);
  assert.match(di('cuando juega mi equipo').texto, /En qué categoría/);
  assert.match(di('q tal quedo el cadete b').texto, /Loiu/);
});

test('frases vagas: pregunta con botones en vez de fallar', () => {
  const r = di('a que hora juega mi hijo');
  assert.match(r.texto, /categoría/);
  assert.match(di(r.sugerencias!.find(s => s.label === 'Cadetes')!.pregunta).texto, /próximos partidos/);
  assert.match(di('el b').texto, /Cadete B juega/);
  assert.match(di('el partido del cadete b donde es').texto, /^Cadete B juega/);
  assert.match(di('y el b?', { contexto: { tema: 'resultado', equipo: 'cadete-a' } }).texto, /0 - 2 Loiu/);
  assert.match(di('mi hijo tiene 10 años, en que equipo juega').texto, /alevines/);
});
test('palabras corrientes que se parecen a un apellido no son un jugador', () => {
  const conRamos = { ...datos, players: [...datos.players, stat('9', 'Andoni Ramos Menor', 'cadete-a', 1)] };
  const p = (q: string) => responder(q, conRamos, { ahora });
  assert.match(p('como vamos').texto, /clasificación/);
  assert.doesNotMatch(p('mejor jugador').texto, /^Andoni/);
  assert.match(p('goles de ramso').texto, /Andoni Ramos/);
});
test('gestiones dichas de cualquier manera', () => {
  const casos: [string, RegExp][] = [
    ['se me ha olvidado la clave', /He olvidado/], ['no me llegan las notificaciones', /Avisos y app/], ['me duele la rodilla', /cita con el fisio/],
    ['quien entrena al cadete a', /no publica qué entrenador/], ['quiero cancelar la cita', /Mis citas/], ['mi hija quiere jugar al futbol', /plazas/],
    ['eres tonto', /persona del club/], ['quien es el presidente', /Pascual/], ['esta aplazado el partido del cadete a', /No consta/],
  ];
  for (const [q, regla] of casos) assert.match(di(q).texto, regla, q);
  assert.equal(di('como lo pongo en el movil').instalar, true);
  assert.match(di('noiz jokatzen du kadete a').texto, /Cadete A juega/);
});
test('si falla dos veces seguidas ofrece el teléfono, y al entender se olvida', () => {
  const uno = di('capital de Francia');
  const dos = di('receta de paella', { contexto: uno.contexto });
  assert.ok(dos.enlaces?.some(e => e.href.startsWith('tel:')));
  assert.equal(di('resultado del cadete a', { contexto: dos.contexto }).contexto?.fallos, undefined);
});
test('propone preguntas mientras se escribe y todas tienen respuesta', () => {
  const equipos = datos.teams.map(t => t.name);
  assert.match(completar('cadete b', equipos)[0].label, /Cadete B/);
  assert.match(completar('notif', equipos)[0].label, /avisos/);
  assert.deepEqual(completar('el', equipos), []);
  for (const { label } of AYUDA) { const r = di(label); assert.ok(r.fisio || r.instalar || !/no lo sé|No estoy seguro/.test(r.texto), label); }
});
test('un jugador apellidado Plaza no se confunde con las plazas de inscripción', () => {
  const con = { ...datos, players: [...datos.players, stat('8', 'Aritz Plaza Gil', 'cadete-a', 3)] };
  assert.match(responder('cuantos goles lleva Aritz Plaza', con, { ahora }).texto, /lleva 3 goles/);
  assert.match(responder('quedan plazas?', con, { ahora }).texto, /inscripción/);
});
