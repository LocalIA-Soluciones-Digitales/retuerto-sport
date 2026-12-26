/**
 * Descarga y recorta los escudos de los clubes de la Federación Vizcaína de Fútbol.
 *
 *   npm run crests              descarga los escudos que falten
 *   npm run crests -- --force   vuelve a descargarlos todos (y reintenta los que faltaban)
 *
 * La lista de clubes (código y nombre) sale del desplegable «Club» de la página de
 * horarios (una sola petición). Si la federación no responde se usa la lista guardada
 * en data/fvf/clubs.json. Los escudos son ficheros estáticos
 * (`/pnfg/pimg/MigracionPV/escudosFVF/<código>_grande.png`), se recortan al contenido
 * con fondo transparente y se guardan en public/escudos/<código>.webp.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cropCrest } from '../lib/crest-image';
import { FvfClient } from '../lib/fvf/client';
import { parseSelect } from '../lib/fvf/parsers';
import type { ClubCrest } from '../lib/crests';

const root = process.cwd();
const clubsPath = path.join(root, 'data', 'fvf', 'clubs.json');
const crestDir = path.join(root, 'public', 'escudos');
const CREST_URL = (code: string) => `https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/${code}_grande.png`;
const USER_AGENT = process.env.FVF_USER_AGENT ?? 'Mozilla/5.0 (compatible; RetuertoSportWeb/1.0; escudos de los clubes)';
/** Escudos propios de mejor calidad que el de la federación. */
const LOCAL_SOURCES: Record<string, string> = { '1061': 'public/escudo-retuerto.jpg' };

/** Clubes que juegan en las ligas del club pero no salen en el desplegable de la federación. */
const EXTRA_CLUBS = [{ code: '1017', name: 'ABANTO CLUB' }];

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Solo clubes de fútbol: fuera colegios/AMPAs (códigos 9xxxx) y entradas anonimizadas. */
const isClub = (club: { code: string; name: string }) => /^\d{4}$/.test(club.code) && !/FICTICIO/i.test(club.name);

async function loadClubList(saved: ClubCrest[]): Promise<{ code: string; name: string }[]> {
  try {
    const client = new FvfClient({ delayMs: 0, maxRequests: 1, userAgent: USER_AGENT });
    const html = await client.get('NFG_LstPartidos?cod_primaria=1000121', { expectContent: false });
    const clubs = html ? parseSelect(html, 'Club').filter(isClub) : [];
    if (clubs.length > 50) return clubs;
  } catch { /* se usa la lista guardada */ }
  if (saved.length) {
    console.log('La federación no ha devuelto la lista de clubes: se usa data/fvf/clubs.json.');
    return saved;
  }
  const fixture = path.join(root, 'tests', 'fixtures', 'semana.html');
  console.log('Sin respuesta de la federación ni lista guardada: se usa la página de horarios de los tests.');
  const { decodeLatin } = await import('../lib/fvf/text');
  return parseSelect(decodeLatin(readFileSync(fixture)), 'Club').filter(isClub);
}

async function download(code: string): Promise<Buffer | null> {
  const local = LOCAL_SOURCES[code];
  if (local && existsSync(path.join(root, local))) return readFileSync(path.join(root, local));
  const response = await fetch(CREST_URL(code), { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok || !(response.headers.get('content-type') ?? '').startsWith('image/')) return null;
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  const force = process.argv.includes('--force');
  const saved: ClubCrest[] = existsSync(clubsPath) ? JSON.parse(readFileSync(clubsPath, 'utf8')) : [];
  const listed = await loadClubList(saved);
  const clubs = [...listed, ...EXTRA_CLUBS.filter(extra => !listed.some(club => club.code === extra.code))];
  mkdirSync(crestDir, { recursive: true });

  const result: ClubCrest[] = [];
  let downloaded = 0, missing = 0;
  for (const club of clubs) {
    const file = path.join(crestDir, `${club.code}.webp`);
    if (existsSync(file) && !force) {
      result.push({ code: club.code, name: club.name, crest: true });
      continue;
    }
    // Los que la federación no tenía no se vuelven a pedir salvo con --force.
    if (!force && saved.some(entry => entry.code === club.code && !entry.crest)) {
      result.push({ code: club.code, name: club.name, crest: false });
      continue;
    }
    if (downloaded + missing > 0 && !LOCAL_SOURCES[club.code]) await sleep(800);
    try {
      const image = await download(club.code);
      if (image) {
        writeFileSync(file, await cropCrest(image));
        downloaded += 1;
        console.log(`  ✓ ${club.code} ${club.name}`);
      } else {
        missing += 1;
        console.log(`  · ${club.code} ${club.name}: sin escudo`);
      }
    } catch (error) {
      missing += 1;
      console.log(`  ✗ ${club.code} ${club.name}: ${(error as Error).message}`);
    }
    result.push({ code: club.code, name: club.name, crest: existsSync(file) });
  }

  result.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  writeFileSync(clubsPath, JSON.stringify(result, null, 1) + '\n');
  console.log(`${clubs.length} clubes · ${downloaded} escudos nuevos · ${missing} sin escudo · ${result.filter(club => club.crest).length} disponibles.`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
