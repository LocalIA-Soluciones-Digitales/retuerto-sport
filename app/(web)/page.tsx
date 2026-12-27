import { AnnouncementGrid } from '../../components/content';
import { InstagramBand } from '../../components/club-bar';
import { ServiceGrid } from '../../components/services';
import { ClubStructuredData } from '../../components/structured-data';
import { HomeHero, HomeSection, ResultsStrip, SeasonBoard, headlineMatches } from '../../components/home';
import { MatchWeeks } from '../../components/match-tile';
import { CategoryTiles } from '../../components/team-cards';
import { TeamJump } from '../../components/team-jump';
import { isExpired } from '../../lib/announcements';
import { crest, heroPhoto } from '../../lib/branding';
import { dayKey } from '../../lib/calendar-dates';
import { getClubData } from '../../lib/club';
import { dateLabel } from '../../lib/dates';
import { weekendMatches } from '../../lib/insights';
import { byDate, homeSchedule, isFinished } from '../../lib/schedule';
import { teamRows } from '../../lib/team-rows';
import { SERVICIOS } from '../../lib/servicios';
import { pageMetadata } from '../../lib/site';

export const revalidate = 3600;
export const metadata = pageMetadata({ path: '/' });

export default async function Home() {
  const data = await getClubData();
  const { matches, teams, announcements, categories, sync } = data;
  // La portada es del primer equipo y el resto de aficionados; la cantera tiene su propio apartado.
  const seniorTeams = teams.filter(team => team.categoryId === 'senior');
  const seniorIds = new Set(seniorTeams.map(team => team.id));
  const seniorMatches = matches.filter(match => seniorIds.has(match.teamId));
  const { upcoming } = homeSchedule(seniorMatches);
  // Últimos resultados de la temporada (no solo la última jornada) para que la franja tenga recorrido.
  const recent = seniorMatches.filter(isFinished).sort((a, b) => byDate(b, a)).slice(0, 10);
  const weekend = weekendMatches(seniorMatches);
  const agenda = weekend.length ? weekend : upcoming.slice(0, 4);
  const atHome = agenda.filter(match => match.clubSide === 'home').length;
  const season = data.seasons[0]?.name ?? '';
  const today = dayKey(new Date().toISOString());
  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  const featured = announcements.filter(item => !isExpired(item)).slice(0, 3);
  const rows = teamRows(data);
  const seniorRows = rows.filter(row => seniorIds.has(row.team.id));
  const seniorCategories = categories.filter(category => category.id === 'senior');

  return <>
    <HomeHero photo={heroPhoto?.src ?? '/campo.webp'} crest={crest?.src} season={season} teamCount={teams.length}
      next={headlineMatches(upcoming, firstTeam?.id)} teams={teams} today={today} />
    <ResultsStrip matches={recent} teams={teams} />

    <HomeSection eyebrow={agenda.length ? `Aficionados · ${agenda.length} partidos · ${atHome} en Ibarreta` : 'Aficionados'} title="Próximos partidos"
      action={{ href: '/partidos', label: 'Todos los partidos' }}>
      {agenda.length
        ? <MatchWeeks matches={agenda} teams={teams} categories={categories} today={today} headings={false} />
        : <p className="empty">No hay partidos publicados para los próximos días. La federación suele publicar los horarios a mitad de semana.</p>}
    </HomeSection>

    {seniorRows.length > 0 && <HomeSection tone="grey" eyebrow={`Temporada ${season}`} title="Cómo vamos" action={{ href: '/equipos#senior', label: 'Aficionados' }}>
      <SeasonBoard rows={seniorRows} categories={seniorCategories}
        updated={sync.source === 'fvf' ? dateLabel(sync.updatedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : undefined} />
    </HomeSection>}

    {featured.length > 0 && <HomeSection eyebrow="Actualidad" title="Anuncios" action={{ href: '/anuncios', label: 'Todos los anuncios' }}>
      <AnnouncementGrid announcements={featured} />
    </HomeSection>}

    <HomeSection tone={featured.length > 0 ? 'grey' : undefined} eyebrow="Para familias y aficionados" title="Servicios del club" action={{ href: '/servicios', label: 'Todos los servicios' }}>
      <ServiceGrid servicios={SERVICIOS.filter(s => ['socios', 'loteria', 'fisio', 'eventos'].includes(s.slug))} compacta />
    </HomeSection>

    <HomeSection tone={featured.length > 0 ? undefined : 'grey'} eyebrow={`Cantera · ${teams.length} equipos`} title="Nuestros equipos" action={{ href: '/equipos', label: 'Todos los equipos' }}>
      <TeamJump teams={teams.map(({ id, name, categoryId }) => ({ id, name, categoryId }))} categories={categories} />
      <CategoryTiles rows={rows} categories={categories} />
    </HomeSection>

    <InstagramBand />
    <ClubStructuredData />
  </>;
}
