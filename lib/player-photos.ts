import 'server-only';
import { existsSync } from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'public', 'fotos', 'jugadores');
const extensions = ['webp', 'jpg', 'jpeg', 'png'];

/**
 * Foto de cada jugador, si el club la ha subido a public/fotos/jugadores/<id>.webp
 * (o .jpg/.png). Solo deben subirse con el consentimiento de la familia.
 */
export function playerPhotos(ids: string[]): Record<string, string> {
  const photos: Record<string, string> = {};
  if (!existsSync(dir)) return photos;
  for (const id of ids) {
    const ext = extensions.find(extension => existsSync(path.join(dir, `${id}.${extension}`)));
    if (ext) photos[id] = `/fotos/jugadores/${id}.${ext}`;
  }
  return photos;
}
