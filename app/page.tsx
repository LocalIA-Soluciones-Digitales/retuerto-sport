import Link from 'next/link';
import { AnnouncementGrid, FormBadges } from '../components/content';
import { ClubMark } from '../components/club-mark';
import { InstagramBand } from '../components/club-bar';
import { ArrowLink, Band } from '../components/editorial';
import { MatchWeeks } from '../components/match-tile';
import { CategoryTiles } from '../components/team-cards';
import { dayKey } from '../lib/calendar-dates';
import boardStyles from '../components/home-board.module.css';
import { Countdown } from '../components/live';
import { FavoriteMatches } from '../components/preferences';
import { TeamJump } from '../components/team-jump';
import { Dorsal } from '../components/players';
import { CalendarButton, MatchdayCard, PointsChart, ResultBar, SeasonStrip } from '../components/visual';
import { isExpired } from '../lib/announcements';
import { crest, heroPhoto } from '../lib/branding';
import { getClubData } from '../lib/club';
import { timeline, weekendMatches } from '../lib/insights';
import { clubPlayers, leaderboard, playerUrl } from '../lib/players';
import { homeSchedule } from '../lib/schedule';
import { teamRows } from '../lib/team-rows';
import { resultFor, teamStats } from '../lib/stats';

export const revalidate = 3600;

export default async function Home() {
  const data = await getClubData();
  const { matches, teams, announcements, tables, categories, competitions } = data;
  const scorers = leaderboard(clubPlayers(data), player => player.total.goals, 5);
  const { upcoming, recent } = homeSchedule(matches);
  const weekend = weekendMatches(matches);
  const agenda = weekend.length ? weekend : upcoming.slice(0, 8);
  const atHome = agenda.filter(match => match.clubSide === 'home').length;
  const season = data.seasons[0]?.name ?? '';

  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  const firstRow = firstTeam && tables.find(table => table.competitionId === firstTeam.competitionId)?.rows.find(row => row.teamId === firstTeam.id);
  const firstMatches = firstTeam ? matches.filter(match => match.teamId === firstTeam.id) : [];
  const firstStats = teamStats(firstMatches);
  const firstLine = timeline(firstMatches);
  const firstCompetition = firstTeam && competitions.find(item => item.id === firstTeam.competitionId);
  const heroMatch = (firstTeam && upcoming.find(match => match.teamId === firstTeam.id && match.date)) ?? upcoming.find(match => match.date);
  const heroTeam = heroMatch && teams.find(team => team.id === heroMatch.teamId);
  const featured = announcements.filter(item => !isExpired(item)).slice(0, 3);
  const heroImage = heroPhoto?.src ?? '/campo.webp';

  const rows = teamRows(data);
  const today = dayKey(new Date().toISOString());
  const recentWins = recent.filter(match => resultFor(match) === 'W').length;

  return <>
    <section className={`hero-full ${boardStyles.heroCompact}`} style={{ '--hero-photo': `url("${heroImage}")` } as React.CSSProperties}>
      <div className="hero-full-inner">
        <div className="hero-copy">
          <p className="band-eyebrow hero-eyebrow">{crest && <ClubMark crest={crest.src} size={30} />} Barakaldo · Bizkaia · Temporada {season}</p>
          <h1>Retuerto Sport <em>somos cantera.</em></h1>
          <p className="hero-lead">Agenda, resultados y clasificaciones de los {teams.length} equipos del club, del primer equipo a los benjamines.</p>
          <div className="hero-cta">
            <ArrowLink href="/partidos" variant="solid">Agenda de partidos</ArrowLink>
            <ArrowLink href="/equipos" variant="light">Nuestros equipos</ArrowLink>
          </div>
        </div>
        {heroMatch && heroMatch.date && <div className="hero-matchday">
          <MatchdayCard match={heroMatch} team={heroTeam}><Countdown date={heroMatch.date} /></MatchdayCard>
          {heroTeam && <CalendarButton team={heroTeam} />}
        </div>}
      </div>
    </section>

    <Band align="left" eyebrow={agenda.length ? `${agenda.length} partidos · ${atHome} en casa` : 'Agenda'} title="Próximos" accent="partidos"
      action={{ href: '/partidos', label: 'Calendario completo' }} className={boardStyles.band}>
      <TeamJump teams={teams.map(({ id, name, categoryId }) => ({ id, name, categoryId }))} categories={categories} />
      <FavoriteMatches matches={upcoming} teams={teams} />
      {agenda.length
        ? <MatchWeeks matches={agenda} teams={teams} categories={categories} today={today} headings={false} />
        : <p className="empty">No hay partidos publicados para los próximos días. La federación suele publicar los horarios a mitad de semana.</p>}
    </Band>

    {recent.length > 0 && <Band tone="paper" align="left" eyebrow={`${recent.length} partidos · ${recentWins} victorias`} title="Últimos" accent="resultados"
      action={{ href: '/partidos?estado=resultados', label: 'Todos los resultados' }} className={boardStyles.band}>
      <MatchWeeks matches={recent} teams={teams} categories={categories} today={today} headings={false} newestFirst />
    </Band>}

    <Band align="left" eyebrow={`Temporada ${season} · ${teams.length} equipos`} title="Nuestros" accent="equipos"
      action={{ href: '/equipos', label: 'Todos los equipos' }} className={boardStyles.band}>
      <CategoryTiles rows={rows} categories={categories} />
    </Band>

    {firstTeam && <Band tone="paper" align="left" eyebrow={[firstCompetition?.name, firstCompetition?.groupName].filter(Boolean).join(' · ')} title={firstTeam.name} accent="jornada a jornada"
      action={{ href: `/equipos/${firstTeam.id}`, label: 'Ver el equipo' }} className={boardStyles.band}>
      <div className="first-team">
        <div className="first-team-summary">
          {firstRow
            ? <p className="big-number">{firstRow.position}º<small> con {firstRow.points} puntos</small></p>
            : firstStats.played > 0 && <p className="big-number">{firstStats.points}<small> puntos en {firstStats.played} partidos</small></p>}
          {firstStats.played > 0 ? <>
            <p>{firstStats.won} victorias, {firstStats.drawn} empates y {firstStats.lost} derrotas · {firstStats.goalsFor} goles a favor y {firstStats.goalsAgainst} en contra</p>
            <ResultBar won={firstStats.won} drawn={firstStats.drawn} lost={firstStats.lost} />
            <SeasonStrip points={firstLine} compact />
            <FormBadges form={firstStats.form} />
          </> : <p>Todavía no hay partidos jugados.</p>}
        </div>
        <PointsChart points={firstLine} />
      </div>
    </Band>}

    {featured.length > 0 && <Band align="left" eyebrow="Actualidad" title="Anuncios" accent="del club" action={{ href: '/anuncios', label: 'Todos los anuncios' }} className={boardStyles.band}>
      <AnnouncementGrid announcements={featured} />
    </Band>}

    {scorers.length > 0 && <Band tone="paper" align="left" eyebrow="Todos los equipos" title="Máximos" accent="goleadores" action={{ href: '/estadisticas', label: 'Ver los rankings' }} className={boardStyles.band}>
      <ol className="ranking">{scorers.map((player, index) => <li key={player.id}>
        <span className={index < 3 ? `rank rank-${index + 1}` : 'rank'}>{index + 1}</span>
        <Link href={playerUrl(player.id)} className="ranking-name"><strong>{player.name}</strong><small>{player.team.name}</small></Link>
        <Dorsal number={player.number} />
        <span className="ranking-value">{player.total.goals}<small> goles</small></span>
      </li>)}</ol>
    </Band>}

    <InstagramBand />
  </>;
}
