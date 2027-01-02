import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { toAnnouncements, type FilaNoticia } from './announcements';
import { rpcServicio } from './gestion/rpc';
import type { Announcement } from './models';

// Noticias de la web pública. Se escriben en /gestion/noticias; al guardar se renueva la etiqueta
// y las páginas que las enseñan se rehacen solas, sin volver a desplegar.
export const ETIQUETA_NOTICIAS = 'noticias';

const leer = unstable_cache(async () => {
  const { data, error } = await rpcServicio<FilaNoticia[]>('retuerto_servicio_noticias');
  // Un error no se guarda en caché: se vuelve a intentar en la siguiente petición.
  if (error) throw new Error(`[noticias] no se han podido leer (${error.code ?? 'sin código'})`);
  return data ?? [];
}, ['noticias-web'], { tags: [ETIQUETA_NOTICIAS], revalidate: 3600 });

let ultimas: FilaNoticia[] = [];

/** Si la base de datos no responde, la web sigue en pie con las últimas que leyó. */
export const getNoticias = cache(async (): Promise<Announcement[]> => {
  try {
    ultimas = await leer();
  } catch (e) {
    console.error((e as Error).message);
  }
  return toAnnouncements(ultimas);
});
