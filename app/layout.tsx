import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, Inter } from 'next/font/google';
import Link from 'next/link';
import { CloudOff, FlaskConical } from 'lucide-react';
import { Brand, Nav } from '../components/nav';
import { Sponsors, TopBar } from '../components/club-bar';
import { InstallBanner } from '../components/install';
import { Motion } from '../components/motion';
import { ClientInit } from '../components/preferences';
import { clubName, crest, description, iconPath, shortName, themeColor } from '../lib/branding';
import { getClubData } from '../lib/club';
import { dateLabel } from '../lib/dates';
import { staleHours } from '../lib/freshness';
import './globals.css';

const display = Big_Shoulders({ subsets: ['latin'], weight: 'variable', axes: ['opsz'], variable: '--font-display', display: 'swap', adjustFontFallback: false });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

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
  return <html lang="es" className={`${display.variable} ${sans.variable}`}><body>
    <a className="skip" href="#contenido">Saltar al contenido</a>
    <TopBar />
    <header className="header"><div className="shell header-inner"><Brand crest={crest?.src ?? null} /><Nav /></div></header>
    <main className="shell main" id="contenido">
      {sync.source === 'demo' && <aside className="demo"><FlaskConical size={15} aria-hidden /><span><strong>Modo demostración.</strong> Los datos deportivos son ficticios hasta la primera sincronización con la federación (<code>npm run sync</code>).</span></aside>}
      {stale !== null && <aside className="demo"><CloudOff size={15} aria-hidden /><span><strong>Datos sin actualizar.</strong> La última actualización desde la federación fue el {dateLabel(sync.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}. Los resultados más recientes pueden faltar; se actualizará solo en cuanto vuelva a funcionar.</span></aside>}
      {children}
    </main>
    <Sponsors />
    <footer className="footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <p className="footer-title">SD Retuerto <em>Sport</em></p>
          <p>Fútbol base y aficionado en Barakaldo, Bizkaia. Toda la cantera, del primer equipo a los benjamines.</p>
        </div>
        <nav className="footer-links" aria-label="Secciones">
          <p className="footer-label">Secciones</p>
          <Link href="/partidos">Partidos</Link><Link href="/equipos">Equipos</Link><Link href="/jugadores">Jugadores</Link>
          <Link href="/clasificaciones">Clasificaciones</Link><Link href="/estadisticas">Estadísticas</Link><Link href="/anuncios">Anuncios</Link>
        </nav>
        <div className="footer-links">
          <p className="footer-label">El club</p>
          <Link href="/club">Información y contacto</Link><Link href="/familias">Familias</Link><Link href="/ajustes">Instalar la app</Link>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>© SD Retuerto Sport · Barakaldo</span>
        {sync.source === 'fvf' && <span className="footer-source">Datos deportivos: <a href="https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpJornada?cod_primaria=1000120">Federación Vizcaína de Fútbol</a> · actualizados el {dateLabel(sync.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
      </div>
    </footer>
    <InstallBanner icon={iconPath('icon-192.png')} />
    <ClientInit />
    <Motion />
  </body></html>;
}
