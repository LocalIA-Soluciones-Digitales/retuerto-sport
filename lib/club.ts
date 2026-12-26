import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readAnnouncements } from './announcements';
import { demoData } from './demo';
import type { ClubData, ClubDataProvider, SportsData } from './models';

const seasonFile = path.join(process.cwd(), 'data', 'fvf', 'season.json');

/** Datos sincronizados desde la federación (npm run sync). Si aún no existen, datos de demostración. */
const fvfProvider: ClubDataProvider = {
  async read() {
    if (!existsSync(seasonFile)) return demoData;
    const data = JSON.parse(readFileSync(seasonFile, 'utf8')) as SportsData;
    return data.teams.length ? data : demoData;
  },
};

export const getClubData = cache(async (): Promise<ClubData> => {
  const sports = await fvfProvider.read();
  return { ...sports, announcements: readAnnouncements() };
});
