import type { MetadataRoute } from 'next';
import { backgroundColor, clubName, iconPath, shortName, themeColor } from '../lib/branding';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: clubName, short_name: shortName,
    description: 'La aplicación del club de fútbol de Barakaldo.', lang: 'es',
    start_url: '/', scope: '/', display: 'standalone', background_color: backgroundColor, theme_color: themeColor,
    icons: [
      { src: iconPath('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: iconPath('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: iconPath('icon-maskable.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
