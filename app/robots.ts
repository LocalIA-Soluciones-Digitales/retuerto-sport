import type { MetadataRoute } from 'next';

/**
 * Las fichas de jugadores y el comparador no se indexan: aunque solo se publiquen
 * jugadores con base legal para ello, no deben aparecer en buscadores por su nombre.
 * Las zonas privadas (panel y portal de familias) tampoco.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/jugadores/', '/comparar', '/gestion', '/mi-club'] },
  };
}
