import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalEvolution, appearanceValue } from '../lib/chart-details';
import type { TimelinePoint } from '../lib/insights';
import type { PlayerAppearance } from '../lib/models';

test('goles acumulados por jornada real, incluso con aplazados y partidos sin marcador ausentes', () => {
  const match=(round:number,own:number,rival:number)=>({ match:{round},own,rival } as TimelinePoint);
  const points=goalEvolution([match(3,3,1),match(1,0,2),match(3,1,1)]);
  assert.deepEqual(points.map(({round,own,rival,matches})=>[round,own,rival,matches.length]),[[1,0,2,1],[3,4,4,2]]);
});
test('estadísticas de jugador: goles, tarjetas y titulares se obtienen de cada acta', () => {
  const a:PlayerAppearance={matchId:'1',started:false,minutes:0,goals:0,goalMinutes:[],yellow:1,red:0};
  assert.equal(appearanceValue(a,'called'),1);
  assert.equal(appearanceValue(a,'played'),0);
  assert.equal(appearanceValue(a,'yellow'),1);
  assert.equal(appearanceValue({...a,started:true,goals:2},'starts'),1);
  assert.equal(appearanceValue({...a,goals:2},'goals'),2);
});
