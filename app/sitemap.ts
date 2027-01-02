import type { MetadataRoute } from 'next';
import { getClubData } from '../lib/club';
import { getNoticias } from '../lib/noticias';
import { absoluteUrl } from '../lib/site';

export const revalidate = 3600;

/** Secciones públicas que interesa indexar (Estadísticas, con el listado de jugadores, y La app llevan noindex). */
const sections = ['partidos', 'equipos', 'anuncios', 'club', 'contacto', 'servicios'];

/**
 * Mapa del sitio. Las fichas de jugadores no se incluyen: la mayoría son menores y
 * su publicación depende del consentimiento de las familias (ver README, «Privacidad»).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, noticias] = await Promise.all([getClubData(), getNoticias()]);
  const updated = new Date(data.sync.updatedAt);
  return [
    { url: absoluteUrl('/'), lastModified: updated, changeFrequency: 'daily', priority: 1 },
    ...sections.map(section => ({ url: absoluteUrl(`/${section}`), lastModified: updated, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...data.teams.map(team => ({ url: absoluteUrl(`/equipos/${team.id}`), lastModified: updated, changeFrequency: 'daily' as const, priority: 0.7 })),
    ...noticias.map(item => ({ url: absoluteUrl(`/anuncios/${item.slug}`), lastModified: new Date(item.date), changeFrequency: 'monthly' as const, priority: 0.5 })),
  ];
}
