/**
 * Sincroniza los datos del Retuerto Sport desde la web pública de la Federación
 * Vizcaína de Fútbol y genera data/fvf/season.json, que es lo que lee la web.
 *
 *   npm run sync                 sincronización normal (prudente, con pausas)
 *   npm run sync -- --rebuild    regenera season.json desde el estado guardado, sin red
 *   npm run sync -- --reset      empieza de cero (vuelve a descubrir grupos y semanas)
 *   npm run sync -- --check      comprueba la salud sin conectarse; sale con código 1 si lleva
 *                                más de STALE_HOURS horas sin sincronizar bien (lo usa GitHub Actions)
 *
 * Variables opcionales: FVF_DELAY_MS, FVF_MAX_REQUESTS, FVF_USER_AGENT.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FvfClient } from '../lib/fvf/client';
import { buildSportsData, emptyState, hoursSinceOk, runSync, STALE_HOURS, type FvfConfig, type SyncState } from '../lib/fvf/sync';

const root = process.cwd();
const configPath = path.join(root, 'config', 'fvf.json');
const dataDir = path.join(root, 'data', 'fvf');
const statePath = path.join(dataDir, 'state.json');
const outputPath = path.join(dataDir, 'season.json');

async function main() {
  const args = new Set(process.argv.slice(2));
  const config = JSON.parse(readFileSync(configPath, 'utf8')) as FvfConfig;

  let state: SyncState = existsSync(statePath) && !args.has('--reset')
    ? JSON.parse(readFileSync(statePath, 'utf8'))
    : emptyState(config.season.fvfCode);
  if (state.seasonCode !== config.season.fvfCode) {
    console.log(`Nueva temporada (${config.season.name}): se empieza un estado nuevo.`);
    state = emptyState(config.season.fvfCode);
  }

  const now = new Date();
  if (args.has('--check')) {
    const hours = hoursSinceOk(state.health ?? { failures: 0, lastOk: state.updatedAt }, now);
    const health = state.health;
    console.log(`Última sincronización correcta: ${health?.lastOk ?? state.updatedAt ?? 'nunca'} (hace ${Number.isFinite(hours) ? hours.toFixed(1) : '∞'} h) · fallos seguidos: ${health?.failures ?? 0}`);
    if (health?.lastError) console.log(`Último error: ${health.lastError}`);
    if (hours > STALE_HOURS) {
      console.error(`La sincronización lleva más de ${STALE_HOURS} horas sin funcionar.`);
      process.exit(1);
    }
    return;
  }

  const warnings: string[] = [];
  const log = (message: string) => console.log(message);

  if (!args.has('--rebuild')) {
    const delayMs = Number(process.env.FVF_DELAY_MS ?? config.requestDelayMs);
    const client = new FvfClient({
      delayMs,
      maxRequests: Number(process.env.FVF_MAX_REQUESTS ?? config.maxRequestsPerRun),
      userAgent: process.env.FVF_USER_AGENT ?? 'Mozilla/5.0 (compatible; RetuertoSportWeb/1.0; sincronizacion diaria de la web del club)',
      log,
    });
    console.log(`Sincronizando ${config.season.name} (club ${config.clubCode}), pausa de ${delayMs} ms entre peticiones…`);
    await runSync({ client, config, state, now, log, warnings });
    console.log(`Peticiones realizadas: ${client.requests}`);
  }

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(statePath, JSON.stringify(state, null, 1) + '\n');
  const data = buildSportsData(config, state, warnings, now);
  writeFileSync(outputPath, JSON.stringify(data, null, 1) + '\n');

  console.log(`\n${data.teams.length} equipos · ${data.matches.length} partidos · ${data.tables.length} clasificaciones · ${data.players.length} jugadores con estadísticas`);
  for (const warning of warnings) console.warn(`AVISO: ${warning}`);
  if (state.health?.failures) console.warn(`FALLO (${state.health.failures} seguidos): ${state.health.lastError}`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
