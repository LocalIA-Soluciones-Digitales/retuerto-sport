import { test } from 'node:test';
import assert from 'node:assert/strict';
import { squadUrl, roundUrl, roundMatchUrl, playerFromMatch, playerMatchBack } from '../lib/navigation-links';

test('la vuelta a plantilla y jornada identifica la pestaña y jornada exactas', () => {
  assert.equal(squadUrl('aficionado-b'), '/equipos/aficionado-b?vista=plantilla#equipo-pestanas');
  assert.equal(roundUrl('aficionado-b', 9), '/equipos/aficionado-b?vista=temporada&partidos=jornadas&jornada=9#partidos');
  assert.equal(roundMatchUrl('/partidos/123'), '/partidos/123?desde=jornada');
});

test('la vuelta al partido solo acepta ids de partidos reales del jugador', () => {
  assert.equal(playerFromMatch('/jugadores/123', '900'), '/jugadores/123?partido=900');
  assert.equal(playerFromMatch(undefined, '900'), undefined);
  assert.equal(playerMatchBack('900', ['900']), '/partidos/900');
  assert.equal(playerMatchBack('https://example.com', ['900']), null);
  assert.equal(playerMatchBack('901', ['900']), null);
});
