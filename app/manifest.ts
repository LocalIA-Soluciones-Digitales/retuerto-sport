import type { MetadataRoute } from 'next';
import { backgroundColor, clubName, iconPath, shortName, themeColor } from '../lib/branding';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: clubName, short_name: shortName,
    description: 'La aplicación del club de fútbol de Barakaldo.', lang: 'es',
    start_url: '/?app=1', scope: '/', display: 'standalone', orientation: 'portrait', categories: ['sports'], background_color: backgroundColor, theme_color: themeColor,
    icons: [
      { src: iconPath('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: iconPath('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: iconPath('icon-maskable.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Partidos', short_name: 'Partidos', url: '/partidos', icons: [{ src: iconPath('icon-192.png'), sizes: '192x192' }] },
      { name: 'Resultados', short_name: 'Resultados', url: '/partidos?estado=resultados', icons: [{ src: iconPath('icon-192.png'), sizes: '192x192' }] },
      { name: 'Equipos', short_name: 'Equipos', url: '/equipos', icons: [{ src: iconPath('icon-192.png'), sizes: '192x192' }] },
      { name: 'Jugadores', short_name: 'Jugadores', url: '/estadisticas?vista=jugadores', icons: [{ src: iconPath('icon-192.png'), sizes: '192x192' }] },
    ],
  };
}
