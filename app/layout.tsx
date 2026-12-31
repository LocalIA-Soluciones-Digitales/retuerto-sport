import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, Inter } from 'next/font/google';
import { VigiaAvisos } from '../components/avisos';
import { Motion } from '../components/motion';
import { ClientInit } from '../components/preferences';
import { clubName, crest, description, iconPath, shortName, themeColor } from '../lib/branding';
import { siteUrl } from '../lib/site';
import './globals.css';

const display = Big_Shoulders({ subsets: ['latin'], weight: 'variable', axes: ['opsz'], variable: '--font-display', display: 'swap', adjustFontFallback: false });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: clubName, template: `%s | ${shortName}` },
  description,
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    siteName: clubName,
    title: clubName,
    description,
    images: [{ url: iconPath('icon-512.png'), width: 512, height: 512, alt: crest ? `Escudo de ${clubName}` : `Icono de ${clubName}` }],
  },
  appleWebApp: { capable: true, title: shortName, statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
  icons: { icon: iconPath('favicon.png'), apple: iconPath('apple-touch-icon.png') },
};
export const viewport: Viewport = { themeColor, viewportFit: 'cover', width: 'device-width', initialScale: 1 };

/** Raíz común a la web pública, el portal de familias y el panel de gestión. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={`${display.variable} ${sans.variable}`}><body>
    {children}
    <ClientInit />
    <VigiaAvisos />
    <Motion />
  </body></html>;
}
