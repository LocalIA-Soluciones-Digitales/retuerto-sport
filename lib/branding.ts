import { realpathSync, statSync } from 'node:fs';
import path from 'node:path';

export const clubName = 'SD Retuerto Sport';
export const shortName = 'Retuerto Sport';
export const description = 'Sigue a los equipos de la SD Retuerto Sport de Barakaldo.';
export const themeColor = '#210d17';
export const backgroundColor = '#f7f6f7';

function findPublicImage(src: string) {
  if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.[a-z]+$/i.test(src)) return null;

  try {
    const publicDirectory = realpathSync(path.join(process.cwd(), 'public'));
    const file = realpathSync(path.join(publicDirectory, src.slice(1)));
    if (!file.startsWith(publicDirectory + path.sep) || !statSync(file).isFile()) return null;
    return { src, file };
  } catch {
    return null;
  }
}

const crestPath = process.env.NEXT_PUBLIC_CLUB_CREST_PATH?.trim();
const heroPath = process.env.NEXT_PUBLIC_CLUB_HERO_PATH?.trim();

// BROMA temporal: quitar '/escudo-broma.png' de la lista para volver al escudo real.
export const crest = (crestPath ? [crestPath] : ['/escudo-broma.png', '/escudo-retuerto.svg', '/escudo-retuerto.png', '/escudo-retuerto.jpg'])
  .filter(src => /\.(png|svg|jpe?g)$/i.test(src))
  .map(findPublicImage)
  .find(Boolean) ?? null;

export const heroPhoto = (heroPath ? [heroPath] : ['/hero-ibarreta.webp', '/hero-ibarreta.jpg'])
  .filter(src => /\.(webp|jpe?g)$/i.test(src))
  .map(findPublicImage)
  .find(Boolean) ?? null;

export const generatedIcons = {
  'icon-192.png': { size: 192, contentSize: 152 },
  'icon-512.png': { size: 512, contentSize: 408 },
  'icon-maskable.png': { size: 512, contentSize: 288 },
  'apple-touch-icon.png': { size: 180, contentSize: 144 },
  'favicon.png': { size: 32, contentSize: 28 },
} as const;

export function iconPath(name: keyof typeof generatedIcons) {
  return crest ? `/club-icons/${name}` : `/${name === 'apple-touch-icon.png' || name === 'favicon.png' ? 'icon-192.png' : name}`;
}
