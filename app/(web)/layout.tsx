import Link from 'next/link';
import { CloudOff, FlaskConical } from 'lucide-react';
import { Brand, Nav } from '../../components/nav';
import { Sponsors, TopBar } from '../../components/club-bar';
import { InstallBanner } from '../../components/install';
import { crest, iconPath } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import { dateLabel } from '../../lib/dates';
import { staleHours } from '../../lib/freshness';

/** Web pública y portal de familias: cabecera, navegación y pie del club. */
export default async function WebLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { sync } = await getClubData();
  const stale = staleHours(sync);
  return <>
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
          <Link href="/club">Información y contacto</Link><Link href="/familias">Familias</Link><Link href="/mi-club">Mi club · acceso</Link>
          <Link href="/gestion">Gestión del club</Link><Link href="/ajustes">Instalar la app</Link>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>© SD Retuerto Sport · Barakaldo · <Link href="/aviso-legal">Aviso legal</Link> · <Link href="/privacidad">Privacidad</Link></span>
        {sync.source === 'fvf' && <span className="footer-source">Datos deportivos: <a href="https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpJornada?cod_primaria=1000120">Federación Vizcaína de Fútbol</a> · actualizados el {dateLabel(sync.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
      </div>
    </footer>
    <InstallBanner icon={iconPath('icon-192.png')} />
  </>;
}
