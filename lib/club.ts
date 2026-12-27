import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readAnnouncements } from './announcements';
import { demoData } from './demo';
import { lineupsFrom, type ClubSheet } from './fvf/players';
import type { ClubData, ClubDataProvider, SportsData } from './models';
import { withLiveStatus } from './schedule';

const seasonFile = path.join(process.cwd(), 'data', 'fvf', 'season.json');
const stateFile = path.join(process.cwd(), 'data', 'fvf', 'state.json');

/** Actas de un season.json anterior a que la sincronización las publicase: se sacan del estado. */
function lineupsFromState(data: SportsData) {
  if (!existsSync(stateFile)) return [];
  const state = JSON.parse(readFileSync(stateFile, 'utf8')) as { sheets?: Record<string, ClubSheet> };
  return lineupsFrom(data.teams, Object.values(state.sheets ?? {}));
}

/** Datos sincronizados desde la federación (npm run sync). Si aún no existen, datos de demostración. */
const fvfProvider: ClubDataProvider = {
  async read() {
    if (!existsSync(seasonFile)) return demoData;
    const data = JSON.parse(readFileSync(seasonFile, 'utf8')) as SportsData;
    if (!data.teams.length) return demoData;
    return data.lineups ? data : { ...data, lineups: lineupsFromState(data) };
  },
};

export const getClubData = cache(async (): Promise<ClubData> => {
  const sports = await fvfProvider.read();
  // El estado de cada partido se recalcula con la hora actual: si la sincronización se retrasa,
  // un partido ya jugado no debe seguir apareciendo como «próximo».
  return { ...sports, matches: withLiveStatus(sports.matches), announcements: readAnnouncements() };
});
