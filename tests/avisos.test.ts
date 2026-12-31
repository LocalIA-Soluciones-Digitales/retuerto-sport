// Avisos al móvil: utilidades puras.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { partidosParaAvisos } from '../lib/avisos/partidos';
import { agrupar, endpointValido, limpiarPreferencias, suscripcionValida, type Aviso } from '../lib/avisos/tipos';
import type { SportsData } from '../lib/models';

const aviso = (tipo: string, n: number): Aviso => ({ tipo, titulo: `Resultado · Equipo ${n}`, cuerpo: `A ${n} – 0 B`, url: `/partidos/${n}`, etiqueta: `r-${n}`, caduca: `2027-01-0${n}T10:00:00+00:00` });

describe('avisos', () => {
  test('solo acepta servicios de envío conocidos', () => {
    for (const url of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(endpointValido(url), url);
    for (const url of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.malo.es/x', 'https://malopush.apple.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@web.push.apple.com/x', '', null]) assert.ok(!endpointValido(url), String(url));
    assert.ok(!suscripcionValida({ endpoint: 'https://web.push.apple.com/x', p256dh: 'corta', auth: 'x' }));
  });

  test('descarta preferencias desconocidas o de otro tipo', () => {
    assert.deepEqual(limpiarPreferencias({ citas: false, pagos: 'no', user_id: 'x', ambito: 'raro', equipos: ['cadete-a', '<b>', 3] }), { citas: false, equipos: ['cadete-a'] });
    assert.deepEqual(limpiarPreferencias(null), {});
  });

  test('junta tres o más avisos de partidos y deja las citas aparte', () => {
    assert.equal(agrupar([aviso('resultados', 1), aviso('resultados', 2)]).length, 2);
    const juntos = agrupar([1, 2, 3, 4, 5, 6].map(n => aviso('resultados', n)).concat({ ...aviso('citas', 1), titulo: 'Cita' }));
    assert.equal(juntos.length, 2);
    assert.equal(juntos[1]!.titulo, '6 resultados del Retuerto');
    assert.match(juntos[1]!.cuerpo, /A 5 – 0 B\ny 1 más$/);
    assert.equal(juntos[1]!.caduca, '2027-01-06T10:00:00+00:00');
  });

  test('manda los partidos por jugar y los recién jugados, con una clave que no depende del acta', () => {
    const base = { competitionId: 'c', round: 3, home: 'Retuerto', away: 'Rival', clubSide: 'home' as const, venue: 'Por confirmar', source: '', updatedAt: '', confirmation: 'confirmed' as const, teamId: 'cadete-a' };
    const data = {
      sync: { source: 'fvf' }, teams: [{ id: 'cadete-a', name: 'Cadete A' }],
      matches: [{ ...base, id: 'cadete-a-j3', date: null, status: 'pending' }, { ...base, round: 1, id: '9', date: '2026-10-01T10:00:00Z', status: 'finished', score: { home: 1, away: 0 } }],
    } as unknown as SportsData;
    const lista = partidosParaAvisos(data, Date.parse('2026-12-31T10:00:00Z'));
    assert.equal(lista.length, 1);
    assert.equal(lista[0]!.clave, 'cadete-a:c:3');
    assert.equal(lista[0]!.campo, '');
    assert.equal(partidosParaAvisos({ ...data, sync: { ...data.sync, source: 'demo' } }).length, 0);
  });
});
