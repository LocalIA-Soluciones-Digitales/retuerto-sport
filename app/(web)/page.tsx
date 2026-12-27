import { InstagramBand } from '../../components/club-bar';
import { ClubStructuredData } from '../../components/structured-data';
import { InicioBand, InicioBody, InicioGrid, LastResult, NewsList, NextMatch, QuickLinks, ResultsTicker, Standing, type Story } from '../../components/inicio';
import { isExpired } from '../../lib/announcements';
import { crest } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import { byDate, homeSchedule, isFinished } from '../../lib/schedule';
import { teamRows } from '../../lib/team-rows';
import { pageMetadata } from '../../lib/site';

export const revalidate = 3600;
export const metadata = pageMetadata({ path: '/' });

/**
 * Portada: lo justo y claro. El próximo partido del primer equipo con cuenta atrás,
 * su último resultado y su puesto, las noticias y accesos directos. La cantera y el
 * resto de equipos tienen su propio apartado.
 */
export default async function Home() {
  const data = await getClubData();
  const { matches, teams, announcements, competitions } = data;
  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  const own = matches.filter(match => match.teamId === firstTeam?.id);
  const next = homeSchedule(own).upcoming.find(match => match.date);
  const last = own.filter(isFinished).sort((a, b) => byDate(b, a))[0];
  const seniorIds = new Set(teams.filter(team => team.categoryId === 'senior').map(team => team.id));
  const seniorResults = matches.filter(match => seniorIds.has(match.teamId) && isFinished(match)).sort((a, b) => byDate(b, a)).slice(0, 10);
  const row = teamRows(data).find(item => item.team.id === firstTeam?.id);
  const season = data.seasons[0]?.name ?? '';
  const news = announcements.filter(item => !isExpired(item)).slice(0, 3);

  const stories: Story[] = [
    ...news.slice(0, 1).map(item => ({ href: `/anuncios/${item.slug}`, tag: 'Noticia', title: item.title, excerpt: item.excerpt, photo: '/fotos/celebracion.webp', featured: true })),
    { href: '/servicios/socios', tag: 'Club', title: 'Hazte socio', photo: '/fotos/duelo.webp' },
    { href: '/equipos', tag: 'Cantera', title: `${teams.length} equipos`, photo: '/fotos/jugadores.webp' },
    { href: '/servicios/loteria', tag: 'Club', title: 'Lotería', photo: '/fotos/regate.webp' },
    { href: '/servicios/eventos', tag: 'Club', title: 'Campus y eventos', photo: '/fotos/celebracion.webp' },
  ];

  return <>
    <InicioBand season={season} stories={stories} crest={crest?.src}>
      <NextMatch match={next} competition={competitions.find(item => item.id === next?.competitionId)?.name} />
    </InicioBand>
    <InicioBody>
      <ResultsTicker matches={seniorResults} teams={teams} />
      <InicioGrid>
        <LastResult match={last} />
        <Standing position={row?.position} points={row?.points} played={row?.played ?? 0} competition={row?.competition} />
        <QuickLinks />
      </InicioGrid>
      <NewsList items={news} />
    </InicioBody>
    <InstagramBand />
    <ClubStructuredData />
  </>;
}
