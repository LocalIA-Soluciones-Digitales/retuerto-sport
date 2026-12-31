/**
 * Manda a la web los partidos recién sincronizados para que avise de los cambios (horarios y
 * resultados) a quien lo haya pedido. Lo usa .github/workflows/sync-fvf.yml después de publicar.
 *
 *   CRON_SECRET=… [SITIO_URL=https://…] npm run avisos
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { partidosParaAvisos } from '../lib/avisos/partidos';
import type { SportsData } from '../lib/models';

async function main() {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) {
    console.log('Sin CRON_SECRET: los avisos al móvil no están configurados.');
    return;
  }
  const sitio = (process.env.SITIO_URL || 'https://retuerto-sport.vercel.app').replace(/\/$/, '');
  const data = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', 'fvf', 'season.json'), 'utf8')) as SportsData;
  const partidos = partidosParaAvisos(data);

  const respuesta = await fetch(`${sitio}/api/avisos`, {
    method: 'POST', headers: { authorization: `Bearer ${secreto}`, 'content-type': 'application/json' },
    body: JSON.stringify({ partidos }), signal: AbortSignal.timeout(150_000),
  });
  console.log(`${partidos.length} partidos comparados → ${respuesta.status} ${(await respuesta.text()).slice(0, 300)}`);
  if (!respuesta.ok) process.exitCode = 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
