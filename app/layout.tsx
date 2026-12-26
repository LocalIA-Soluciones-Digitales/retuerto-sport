import type { Metadata, Viewport } from 'next';
import { CloudOff, FlaskConical } from 'lucide-react';
import { Brand, Nav } from '../components/nav';
import { InstallBanner } from '../components/install';
import { ClientInit } from '../components/preferences';
import { clubName, crest, description, iconPath, shortName, themeColor } from '../lib/branding';
import { getClubData } from '../lib/club';
import { dateLabel } from '../lib/dates';
import { staleHours } from '../lib/freshness';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://retuerto-sport.vercel.app/'),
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
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { sync } = await getClubData();
  const stale = staleHours(sync);
  return <html lang="es"><body>
    <a className="skip" href="#contenido">Saltar al contenido</a>
    <header className="header"><div className="shell header-inner"><Brand crest={crest?.src ?? null} /><Nav /></div></header>
    <main className="shell main" id="contenido">
      {sync.source === 'demo' && <aside className="demo"><FlaskConical size={15} aria-hidden /><span><strong>Modo demostración.</strong> Los datos deportivos son ficticios hasta la primera sincronización con la federación (<code>npm run sync</code>).</span></aside>}
      {stale !== null && <aside className="demo"><CloudOff size={15} aria-hidden /><span><strong>Datos sin actualizar.</strong> La última actualización desde la federación fue el {dateLabel(sync.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}. Los resultados más recientes pueden faltar; se actualizará solo en cuanto vuelva a funcionar.</span></aside>}
      {children}
    </main>
    <footer className="footer pt-5"><div className="shell"><strong>SD RETUERTO SPORT</strong><span>Barakaldo, Bizkaia</span>
      {sync.source === 'fvf' && <span className="footer-source">Datos deportivos: <a href="https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpJornada?cod_primaria=1000120">Federación Vizcaína de Fútbol</a> · actualizados el {dateLabel(sync.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
    </div></footer>
    <InstallBanner icon={iconPath('icon-192.png')} />
    <ClientInit />
  </body></html>;
}
