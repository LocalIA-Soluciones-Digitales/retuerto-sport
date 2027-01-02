import { InstagramBand } from '../../components/club-bar';
import { ClubStructuredData } from '../../components/structured-data';
import { HomeNext, HomeSummary, type HomeTeam } from '../../components/home-team';
import { InicioBand, InicioBody, InicioGrid, MobileStories, NewsList, QuickLinks, ResultsTicker, type Story } from '../../components/inicio';
import { isExpired } from '../../lib/announcements';
import { crest } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import { getNoticias } from '../../lib/noticias';
import { byDate, isFinished, isNext } from '../../lib/schedule';
import { teamRows } from '../../lib/team-rows';
import { pageMetadata } from '../../lib/site';

export const revalidate = 3600;
export const metadata = pageMetadata({ path: '/' });

/**
 * Portada: lo justo y claro. El próximo partido del primer equipo (o del favorito) con cuenta atrás,
 * su último resultado y su puesto, las noticias y accesos directos. La cantera y el
 * resto de equipos tienen su propio apartado.
 */
export default async function Home() {
  const [data, announcements] = await Promise.all([getClubData(), getNoticias()]);
  const { matches, teams, competitions } = data;
  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  // Resumen de cada equipo: la portada enseña el primer equipo o el favorito de quien la visita.
  const rows = teamRows(data);
  const homeTeams: HomeTeam[] = teams.map(team => {
    const own = matches.filter(match => match.teamId === team.id);
    const next = own.filter(match => isNext(match)).sort(byDate).slice(0, 3);
    const row = rows.find(item => item.team.id === team.id);
    // Tres filas de la tabla con el equipo en medio (o en un extremo, si es primero o último).
    const table = [...data.tables.find(item => item.competitionId === team.competitionId)?.rows ?? []].sort((a, b) => a.position - b.position);
    const index = table.findIndex(item => item.teamId === team.id);
    const from = Math.max(0, Math.min(index - 1, table.length - 3));
    const nearby = index < 0 ? [] : table.slice(from, from + 3).map(item => ({ position: item.position, club: item.club, points: item.points, own: item.teamId === team.id }));
    return {
      id: team.id, name: team.name, next,
      nextCompetition: competitions.find(item => item.id === next[0]?.competitionId)?.name,
      last: own.filter(isFinished).sort((a, b) => byDate(b, a))[0],
      position: row?.position, points: row?.points, played: row?.played ?? 0, competition: row?.competition, nearby,
    };
  });
  const defaultId = firstTeam?.id ?? '';
  // Franja de resultados: la última jornada jugada de cada equipo del club, del primer equipo a los más pequeños.
  const lastResults = homeTeams.flatMap(team => team.last ? [team.last] : []);
  const season = data.seasons[0]?.name ?? '';
  const news = announcements.filter(item => !isExpired(item)).slice(0, 3);

  const stories: Story[] = [
    ...news.slice(0, 1).map(item => ({ href: `/anuncios/${item.slug}`, tag: 'Noticia', title: item.title, excerpt: item.excerpt, photo: item.image ?? '/fotos/regate.webp', featured: true })),
    { href: '/servicios#socios', tag: 'Club', title: 'Hazte socio', photo: '/fotos/dorsal-17.webp' },
    { href: '/equipos', tag: 'Cantera', title: `${teams.length} equipos`, photo: '/fotos/capitan.webp' },
    { href: '/servicios#loteria', tag: 'Club', title: 'Lotería', photo: '/fotos/carrera.webp' },
    { href: '/servicios#eventos', tag: 'Club', title: 'Campus y eventos', photo: '/fotos/celebracion.webp' },
  ];

  return <>
    <InicioBand season={season} stories={stories} crest={crest?.src}>
      <HomeNext teams={homeTeams} defaultId={defaultId} />
    </InicioBand>
    <InicioBody>
      <ResultsTicker matches={lastResults} teams={teams} />
      <InicioGrid>
        <HomeSummary teams={homeTeams} defaultId={defaultId} />
        <QuickLinks />
      </InicioGrid>
      <MobileStories stories={stories} />
      <NewsList items={news} />
    </InicioBody>
    <InstagramBand />
    <ClubStructuredData />
  </>;
}
