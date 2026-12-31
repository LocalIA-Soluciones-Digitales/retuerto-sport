import clubs from '../data/fvf/clubs.json';
import { key } from './fvf/text';

/** Club de la federación con su código y si tenemos su escudo en public/escudos. */
export interface ClubCrest { code: string; name: string; crest: boolean }

/**
 * Equipos cuyo nombre no permite deducir el club. Clave: nombre del equipo tal como
 * lo muestra la web, sin comillas ni tildes (ver `key`); valor: código de club FVF.
 */
const OVERRIDES: Record<string, string> = {
  // La federación llama «Zorroza F.C.» al club; por nombre se confundía con el Zorrotzako (fútbol sala).
  'ZORROTZA FC 2017': '1015',
};

/** Formas jurídicas y abreviaturas que no identifican al club. */
const LEGAL = new Set([
  'C', 'CD', 'SD', 'UD', 'UC', 'FC', 'CF', 'CFS', 'CFST', 'KE', 'KT', 'FT', 'FK', 'FKE', 'FKK', 'FKT', 'KFT', 'KTF', 'AFK', 'AD', 'ADF', 'ADA',
  'CDF', 'KK', 'JD', 'SC', 'CAT', 'AT', 'IK', 'KEAD', 'FEAD', 'AFCD', 'S', 'D', 'F', 'CLUB', 'KLUBA', 'DPVA', 'DE', 'DEPORTES',
]);
/** Palabras que distinguen equipos dentro de un mismo club. */
const TEAM_WORDS = new Set([
  'INF', 'INFANTIL', 'ALEVIN', 'ALEVINES', 'BENJAMIN', 'BENJAMINES', 'CADETE', 'JUVENIL', 'TXIKI', 'PREBENJAMIN',
  'BELTZA', 'BERDEA', 'ZURIA', 'TXURIA', 'GORRIA', 'URDINA', 'HORIA', 'MOREA', 'LARANJA', 'ARROSA', 'ZURIGORRIA',
  'AZUL', 'ROJO', 'VERDE', 'NEGRO', 'BLANCO', 'AMARILLO',
]);
/** Fuera del fútbol base: fútbol sala, veteranos y fútbol andando. */
const EXCLUDED = /\b(F\.?S\.?|FUTSAL|SALA|VETERANOS|WALKING)\b/;

const tokens = (text: string) => key(text).split(/[^A-Z0-9Ñ]+/).filter(Boolean);
const clubTokens = (name: string) => tokens(name).filter(word => !LEGAL.has(word));
const teamTokens = (name: string) => tokens(name.replace(/"[^"]*"/g, ' '))
  .filter(word => !LEGAL.has(word) && !TEAM_WORDS.has(word) && !/^\d+$/.test(word) && word.length > 1);

const candidates = (clubs as ClubCrest[])
  .filter(club => club.crest && !club.code.startsWith('5') && !EXCLUDED.test(club.name))
  .map(club => ({ code: club.code, words: clubTokens(club.name), legal: new Set(tokens(club.name).filter(word => LEGAL.has(word))) }))
  .filter(club => club.words.length);
const known = new Set((clubs as ClubCrest[]).filter(club => club.crest).map(club => club.code));

/** Código de club FVF de un equipo, deducido de su nombre. */
export function clubCodeFor(teamName: string): string | null {
  const override = OVERRIDES[key(teamName)];
  if (override) return override;
  const words = teamTokens(teamName);
  if (!words.length) return null;
  const legal = new Set(tokens(teamName.replace(/"[^"]*"/g, ' ')).filter(word => LEGAL.has(word)));

  let best: { code: string; score: number } | null = null;
  const firstWord: string[] = [];
  for (const club of candidates) {
    // Palabras iguales (o abreviadas: «Ath.» → «Athletic») en el mismo orden desde el principio.
    let matched = 0, exact = 0;
    while (matched < words.length && matched < club.words.length && club.words[matched].startsWith(words[matched])) {
      if (club.words[matched] === words[matched]) exact += 1;
      matched += 1;
    }
    if (!matched) continue;
    firstWord.push(club.code);
    const complete = matched === club.words.length || matched === words.length;
    if (!complete) continue;
    const sharedLegal = [...legal].filter(word => club.legal.has(word)).length;
    const score = matched * 100 + exact * 10 + sharedLegal * 3 - (club.words.length - matched) * 2 - Number(club.code) / 1e5;
    if (!best || score > best.score) best = { code: club.code, score };
  }
  if (best) return best.code;
  // «Dinamo Alevin Rompeolas» → único club que empieza por «Dinamo».
  return firstWord.length === 1 ? firstWord[0] : null;
}

/** Se sube al regenerar escudos, para que los navegadores no sigan enseñando los guardados. */
const CREST_VERSION = 3;

/** Ruta del escudo recortado de un equipo, o null si no lo tenemos. */
export function crestFor(teamName: string): string | null {
  const code = clubCodeFor(teamName);
  return code && known.has(code) ? `/escudos/${code}.webp?v=${CREST_VERSION}` : null;
}
