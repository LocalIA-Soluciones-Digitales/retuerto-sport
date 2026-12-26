import Link from 'next/link';
import { ArrowRight, BarChart3, CalendarDays, MapPin, Trophy } from 'lucide-react';
import { AnnouncementGrid, FormBadges, Heading, MatchCard, MatchGrid, MatchList, TeamCard } from '../components/content';
import { ClubMark } from '../components/club-mark';
import { FavoriteMatches } from '../components/preferences';
import { isExpired } from '../lib/announcements';
import { crest, heroPhoto } from '../lib/branding';
import { getClubData } from '../lib/club';
import { homeSchedule } from '../lib/schedule';

export const revalidate = 3600;

export default async function Home() {
  const { matches, teams, announcements, tables, categories, competitions } = await getClubData();
  const { upcoming, nextWeek, agenda, recent } = homeSchedule(matches);

  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  const firstRow = firstTeam && tables.find(table => table.competitionId === firstTeam.competitionId)?.rows.find(row => row.teamId === firstTeam.id);
  const firstNext = firstTeam && upcoming.find(match => match.teamId === firstTeam.id);
  const firstCompetition = firstTeam && competitions.find(item => item.id === firstTeam.competitionId);
  const featured = announcements.filter(item => !isExpired(item)).slice(0, 3);

  return <>
    <section
      className={heroPhoto ? 'hero hero-ibarreta' : 'hero'}
      style={heroPhoto ? { backgroundImage: `var(--ibarreta-overlay), url("${heroPhoto.src}"), url('/campo.webp')` } : undefined}
    >
      <div className="hero-content">
        <div className="hero-location">{crest ? <ClubMark crest={crest.src} size={38} /> : <MapPin size={15} />} BARAKALDO, BIZKAIA</div>
        <h1>RETUERTO<br />SPORT<span>.</span></h1>
        <p>Toda la actualidad del club: anuncios, partidos, resultados y estadísticas de todos nuestros equipos, del primer equipo a los benjamines.</p>
        <div className="hero-actions"><Link className="button primary" href="/partidos"><CalendarDays size={17} /> Agenda de partidos <ArrowRight size={16} /></Link><Link className="button secondary" href="/equipos">Nuestros equipos <ArrowRight size={16} /></Link></div>
      </div>
    </section>

    {featured.length > 0 && <section className="block"><Heading title="Anuncios" href="/anuncios" action="Todos los anuncios" /><AnnouncementGrid announcements={featured} /></section>}

    <FavoriteMatches matches={upcoming} teams={teams} />

    {firstTeam && <section className="block">
      <Heading title={firstTeam.name} href={`/equipos/${firstTeam.id}`} action="Ver equipo" />
      <div className="first-team">
        <div className="panel first-team-summary">
          <p className="eyebrow">{firstCompetition?.name}{firstCompetition?.groupName ? ` · ${firstCompetition.groupName}` : ''}</p>
          {firstRow ? <>
            <p className="big-number">{firstRow.position}º<small> · {firstRow.points} puntos</small></p>
            <p>{firstRow.won} victorias, {firstRow.drawn} empates y {firstRow.lost} derrotas · {firstRow.for} goles a favor y {firstRow.against} en contra</p>
            <FormBadges form={firstRow.form} />
          </> : <p>Clasificación pendiente de sincronizar.</p>}
        </div>
        {firstNext ? <MatchCard match={firstNext} showTeam={false} /> : <p className="empty">Sin próximo partido programado.</p>}
      </div>
    </section>}

    <section className="block"><Heading title={nextWeek.length ? 'Partidos de esta semana' : 'Próximos partidos'} href="/partidos" action="Agenda completa" /><MatchList matches={agenda} teams={teams} /></section>
    <section className="block"><Heading title="Últimos resultados" href="/partidos?estado=resultados" action="Todos los resultados" /><MatchGrid matches={recent} teams={teams} empty="Todavía no hay resultados." /></section>

    <section className="block"><Heading title="Nuestros equipos" href="/equipos" action="Ver la cantera" />
      {categories.map(category => {
        const list = teams.filter(team => team.categoryId === category.id);
        return list.length ? <div key={category.id} className="category-block"><h3 className="category-title">{category.name}</h3><div className="team-grid">{list.map(team => <TeamCard key={team.id} team={team} />)}</div></div> : null;
      })}
    </section>
    <div className="link-row">
      <Link className="standings-link" href="/clasificaciones"><Trophy size={19} /> Clasificaciones <ArrowRight size={16} /></Link>
      <Link className="standings-link" href="/estadisticas"><BarChart3 size={19} /> Estadísticas del club <ArrowRight size={16} /></Link>
    </div>
  </>;
}
