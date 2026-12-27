import Link from 'next/link';
import { CloudOff, FlaskConical } from 'lucide-react';
import { AccessKey, Brand, Nav, type TeamGroup } from '../../components/nav';
import { Sponsors, TopBar, type TopBarMatch } from '../../components/club-bar';
import { matchUrl } from '../../lib/match-detail';
import { InstallBanner } from '../../components/install';
import { crest, iconPath } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import { dateLabel } from '../../lib/dates';
import { staleHours } from '../../lib/freshness';
import { categoryColor } from '../../lib/insights';
import type { ClubData } from '../../lib/models';

/** Edad de cada categoría (fútbol federado): límite de edad y años de nacimiento respecto al inicio de la temporada. */
const AGES: Partial<Record<string, { label: string; from?: number; to?: number }>> = {
  senior: { label: 'Absoluta' },
  juvenil: { label: 'Sub-19', from: 18, to: 16 },
  cadete: { label: 'Sub-16', from: 15, to: 14 },
  infantil: { label: 'Sub-14', from: 13, to: 12 },
  alevin: { label: 'Sub-12', from: 11, to: 10 },
  benjamin: { label: 'Sub-10', from: 9, to: 8 },
};

/** Equipos por categoría (del primer equipo a los benjamines) con su competición y su puesto, para el menú. */
function teamGroups(data: ClubData): TeamGroup[] {
  const startYear = Number(data.seasons[0]?.name.slice(0, 4)) || new Date().getFullYear();
  return [...data.categories].sort((a, b) => a.order - b.order).map(category => {
    const age = AGES[category.id];
    return {
      id: category.id,
      category: category.name,
      color: categoryColor[category.id],
      age: age?.label ?? '',
      born: age?.from ? `Nacidos ${startYear - age.from}–${startYear - age.to!}` : 'Mayores de 18',
      teams: data.teams.filter(team => team.categoryId === category.id).map(team => {
        const competition = data.competitions.find(item => item.id === team.competitionId);
        const row = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(item => item.teamId === team.id);
        return { id: team.id, name: team.name, sub: competition ? [competition.name, competition.groupName].filter(Boolean).join(' · ') : '', position: row?.position, points: row?.points };
      }),
    };
  }).filter(group => group.teams.length);
}

/** Próximo partido del primer equipo (o del primer equipo con partido) para la franja superior. */
function topBarMatch(data: ClubData): TopBarMatch | undefined {
  const now = Date.now();
  const upcoming = data.matches
    .filter(match => match.date && !match.score && match.status !== 'postponed' && new Date(match.date).getTime() > now - 2 * 3_600_000)
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const first = data.teams[0];
  const match = (first && upcoming.find(item => item.teamId === first.id)) ?? upcoming[0];
  if (!match) return undefined;
  const competition = data.competitions.find(item => item.id === match.competitionId);
  const day = dateLabel(match.date!, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
  const when = match.timeTbd ? `${day} · hora por confirmar` : `${day} · ${dateLabel(match.date!, { hour: '2-digit', minute: '2-digit' })}`;
  return { href: matchUrl(match), home: match.home, away: match.away, clubSide: match.clubSide, when, competition: competition ? `${competition.name} · J${match.round}` : `J${match.round}` };
}

/** Web pública y portal de familias: cabecera, navegación y pie del club. */
export default async function WebLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const data = await getClubData();
  const { sync } = data;
  const stale = staleHours(sync);
  return <>
    <a className="skip" href="#contenido">Saltar al contenido</a>
    <TopBar next={topBarMatch(data)} />
    <header className="header"><div className="shell header-inner"><Brand crest={crest?.src ?? null} /><Nav teams={teamGroups(data)} crest={crest?.src ?? null} /><AccessKey /></div></header>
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
          <Link href="/estadisticas">Estadísticas</Link><Link href="/anuncios">Anuncios</Link>
        </nav>
        <div className="footer-links">
          <p className="footer-label">El club</p>
          <Link href="/club">Información y contacto</Link><Link href="/familias">Familias</Link><Link href="/servicios">Servicios</Link><Link href="/servicios/socios">Hazte socio</Link><Link href="/acceso">Acceso · Mi club</Link>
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
