/**
 * Descarga y recorta los escudos de los clubes de la Federación Vizcaína de Fútbol.
 *
 *   npm run crests              descarga los escudos que falten
 *   npm run crests -- --force   vuelve a descargarlos todos (y reintenta los que faltaban)
 *   npm run crests -- --only=1003,1030   regenera solo esos
 *
 * La lista de clubes (código y nombre) sale del desplegable «Club» de la página de
 * horarios (una sola petición). Si la federación no responde se usa la lista guardada
 * en data/fvf/clubs.json. Los escudos son ficheros estáticos
 * (`/pnfg/pimg/MigracionPV/escudosFVF/<código>_grande.png`), se recortan al contenido
 * con fondo transparente y se guardan en public/escudos/<código>.webp.
 * Si se cambia un escudo ya publicado hay que subir CREST_VERSION en lib/crests.ts.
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
/**
 * Escudos de mejor calidad que el de la federación, que para muchos clubes es un PNG
 * de 125 px (o de 40 px) y se ve borroso o mal recortado. Valor: fichero del repositorio
 * o URL (los SVG de Wikipedia se rasterizan a alta resolución). El `<código>.png` de la
 * federación, sin «_grande», está entero en algunos clubes cuyo «_grande» viene cortado.
 */
const BETTER_SOURCES: Record<string, string> = {
  '1061': 'public/escudo-retuerto.jpg',
  '1002': 'https://upload.wikimedia.org/wikipedia/en/2/23/Arenas_Club_de_Getxo_logo.svg',
  '1003': 'https://upload.wikimedia.org/wikipedia/en/b/ba/Club_Portugalete_logo.svg',
  '1004': 'https://upload.wikimedia.org/wikipedia/en/6/69/CD_Basconia.svg',
  '1006': 'https://www.lapreferente.com/imagenes/escudos/escudo-3087.png',
  '1009': 'https://upload.wikimedia.org/wikipedia/en/d/df/Barakaldo_CF_logo.svg',
  '1013': 'https://www.futbolpedia.es/media/clubes/escudo_club-761.jpg',
  '1014': 'https://www.futbolpedia.es/media/clubes/escudo_club-819.jpg',
  '1016': 'https://www.futbolpedia.es/media/clubes/escudo_club-804.jpg',
  '1017': 'https://www.lapreferente.com/imagenes/escudos/escudo-5767.png',
  '1019': 'https://upload.wikimedia.org/wikipedia/en/2/22/Gernika_Club_logo.svg',
  '1020': 'https://upload.wikimedia.org/wikipedia/en/a/a3/SCD_Durango.svg',
  '1030': 'https://www.lapreferente.com/imagenes/escudos/escudo-6059.jpg',
  '1031': 'https://www.lapreferente.com/imagenes/escudos/escudo-3468.png',
  '1033': 'https://www.futbolpedia.es/media/clubes/escudo_club-774.jpg',
  '1034': 'https://upload.wikimedia.org/wikipedia/en/2/2f/SD_Leioa_logo.svg',
  '1036': 'https://www.futbolpedia.es/media/clubes/escudo_club-781.jpg',
  '1037': 'https://upload.wikimedia.org/wikipedia/en/e/e1/SD_Indautxu_logo.svg',
  '1038': 'https://upload.wikimedia.org/wikipedia/en/d/d0/CD_Getxo_logo.png',
  '1041': 'https://www.lapreferente.com/imagenes/escudos/escudo-3750.png',
  '1043': 'https://www.futbolpedia.es/media/clubes/escudo_club-841.jpg',
  '1044': 'https://www.futbolpedia.es/media/clubes/escudo_club-778.jpg',
  '1047': 'https://www.futbolpedia.es/media/clubes/escudo_club-762.jpg',
  '1053': 'https://upload.wikimedia.org/wikipedia/en/d/df/CD_Santurtzi.svg',
  '1059': 'https://www.futbolpedia.es/media/clubes/escudo_club-782.jpg',
  '1072': 'https://www.futbolpedia.es/media/clubes/escudo_club-803.jpg',
  '1078': 'https://www.lapreferente.com/imagenes/escudos/escudo-5114.jpg',
  '1083': 'https://www.futbolpedia.es/media/clubes/escudo_club-1592.jpg',
  '1086': 'https://upload.wikimedia.org/wikipedia/en/f/f8/Danok_Bat_CF.png',
  '1088': 'https://www.lapreferente.com/imagenes/escudos/escudo-6148.jpg',
  '1089': 'https://www.futbolpedia.es/media/clubes/escudo_club-851.jpg',
  '1092': 'https://www.futbolpedia.es/media/clubes/escudo_club-823.jpg',
  '1119': 'https://www.lapreferente.com/imagenes/escudos/escudo-6144.png',
  '1122': 'https://www.futbolpedia.es/media/clubes/escudo_club-982.jpg',
  '1124': 'https://www.lapreferente.com/imagenes/escudos/escudo-13797.jpg',
  '1129': 'https://www.lapreferente.com/imagenes/escudos/escudo-6057.jpg',
  '1133': 'https://www.futbolpedia.es/media/clubes/escudo_club-834.jpg',
  '1145': 'https://www.futbolpedia.es/media/clubes/escudo_club-846.jpg',
  '1146': 'https://www.futbolpedia.es/media/clubes/escudo_club-848.jpg',
  '1152': 'https://www.futbolpedia.es/media/clubes/escudo_club-779.jpg',
  '1181': 'https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/1181.png',
  '1197': 'https://www.futbolpedia.es/media/clubes/escudo_club-928.jpg',
  '1198': 'https://www.lapreferente.com/imagenes/escudos/escudo-6171.jpg',
  '1199': 'https://www.futbolpedia.es/media/clubes/escudo_club-980.jpg',
  '1200': 'https://www.futbolpedia.es/media/clubes/escudo_club-842.jpg',
  '1202': 'https://www.lapreferente.com/imagenes/escudos/escudo-18655.jpg',
  '1203': 'https://www.lapreferente.com/imagenes/escudos/escudo-6167.png',
  '1204': 'https://www.futbolpedia.es/media/clubes/escudo_club-984.jpg',
  '1216': 'https://www.lapreferente.com/imagenes/escudos/escudo-6137.jpg',
  '1225': 'https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/1225.png',
  '1253': 'https://www.lapreferente.com/imagenes/escudos/escudo-6090.jpg',
  '1273': 'https://www.futbolpedia.es/media/clubes/escudo_club-977.jpg',
  '1276': 'https://www.futbolpedia.es/media/clubes/escudo_club-827.jpg',
  '1288': 'https://www.futbolpedia.es/media/clubes/escudo_club-840.jpg',
  '1311': 'https://www.lapreferente.com/imagenes/escudos/escudo-6100.jpg',
  '1312': 'https://www.futbolpedia.es/media/clubes/escudo_club-1596.jpg',
  '1322': 'https://www.futbolpedia.es/media/clubes/escudo_club-845.jpg',
  '1326': 'https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/1326.png',
  '1357': 'https://www.lapreferente.com/imagenes/escudos/escudo-3495.png',
  '1359': 'https://www.lapreferente.com/imagenes/escudos/escudo-6152.jpg',
  '1383': 'https://www.lapreferente.com/imagenes/escudos/escudo-5768.png',
  '1393': 'https://www.lapreferente.com/imagenes/escudos/escudo-6092.jpg',
  '1400': 'https://www.lapreferente.com/imagenes/escudos/escudo-6098.jpg',
  '1417': 'https://futbolme.com/static/img/club/escudo17618.png',
  '1465': 'https://www.lapreferente.com/imagenes/escudos/escudo-6153.jpg',
  '1485': 'https://www.futbolpedia.es/media/clubes/escudo_club-985.jpg',
  '1522': 'https://astrabuduako.com/wp-content/uploads/erandioko-betiko-neskak-escudo.webp',
  '1530': 'https://astrabuduako.com/wp-content/uploads/san-lorenzo-futbol-club-escudo.webp',
  '1550': 'https://www.lapreferente.com/imagenes/escudos/escudo-6163.png',
  '1577': 'https://www.futbolpedia.es/media/clubes/escudo_club-1587.jpg',
  '1606': 'https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/1606.png',
  '1646': 'https://www.fvf-bff.eus/pnfg/pimg/MigracionPV/escudosFVF/1646.png',
};

/** Escudos con letras oscuras sueltas o sin contorno: solo se leen sobre blanco, así que llevan placa blanca. */
const WHITE_PLATE = new Set(['1066', '1147', '1165', '1253', '1273', '1393', '1417', '1632']);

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

async function fetchImage(url: string): Promise<Buffer | null> {
  let response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  // Wikimedia limita las peticiones seguidas (429): se reintenta con espera creciente.
  for (let attempt = 1; (response.status === 429 || response.status >= 500) && attempt <= 4; attempt++) {
    await sleep(Number(response.headers.get('retry-after')) * 1000 || 2000 * 2 ** attempt);
    response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  }
  if (!response.ok || !(response.headers.get('content-type') ?? '').startsWith('image/')) return null;
  return Buffer.from(await response.arrayBuffer());
}

async function download(code: string): Promise<Buffer | null> {
  const better = BETTER_SOURCES[code];
  if (better && !better.startsWith('http') && existsSync(path.join(root, better))) return readFileSync(path.join(root, better));
  if (better?.startsWith('http')) {
    const image = await fetchImage(better).catch(() => null);
    if (image) return image;
    console.warn(`  ! ${code}: no se pudo descargar ${better}; se usa el de la federación (de baja calidad)`);
  }
  return fetchImage(CREST_URL(code));
}

async function main() {
  const force = process.argv.includes('--force');
  // --only=1003,1030 regenera solo esos escudos.
  const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7).split(',');
  const saved: ClubCrest[] = existsSync(clubsPath) ? JSON.parse(readFileSync(clubsPath, 'utf8')) : [];
  const listed = await loadClubList(saved);
  const clubs = [...listed, ...EXTRA_CLUBS.filter(extra => !listed.some(club => club.code === extra.code))];
  mkdirSync(crestDir, { recursive: true });

  const result: ClubCrest[] = [];
  let downloaded = 0, missing = 0;
  for (const club of clubs) {
    const file = path.join(crestDir, `${club.code}.webp`);
    if (only && !only.includes(club.code)) {
      result.push({ code: club.code, name: club.name, crest: existsSync(file) });
      continue;
    }
    if (existsSync(file) && !force && !only) {
      result.push({ code: club.code, name: club.name, crest: true });
      continue;
    }
    // Los que la federación no tenía no se vuelven a pedir salvo con --force.
    if (!force && !only && saved.some(entry => entry.code === club.code && !entry.crest)) {
      result.push({ code: club.code, name: club.name, crest: false });
      continue;
    }
    if (downloaded + missing > 0 && !BETTER_SOURCES[club.code]?.startsWith('public/')) await sleep(800);
    try {
      const image = await download(club.code);
      if (image) {
        writeFileSync(file, await cropCrest(image, undefined, { plate: WHITE_PLATE.has(club.code) }));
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
