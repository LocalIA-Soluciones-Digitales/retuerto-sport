import Link from 'next/link';
import { AnnouncementGrid, FormBadges } from '../components/content';
import { ClubMark } from '../components/club-mark';
import { ArrowLink, Band } from '../components/editorial';
import { FixtureBoard, TeamBoard, type TeamRow } from '../components/home-board';
import boardStyles from '../components/home-board.module.css';
import { Countdown, Porra, type PorraMatch } from '../components/live';
import { FavoriteMatches } from '../components/preferences';
import { Dorsal } from '../components/players';
import { CalendarButton, MatchdayCard, PointsChart, ResultBar, SeasonStrip } from '../components/visual';
import { isExpired } from '../lib/announcements';
import { crest, heroPhoto } from '../lib/branding';
import { getClubData } from '../lib/club';
import { finishedOf, timeline, weekendMatches } from '../lib/insights';
import type { FormResult } from '../lib/models';
import { clubPlayers, leaderboard, playerUrl } from '../lib/players';
import { homeSchedule } from '../lib/schedule';
import { goalsOf, resultFor, teamStats } from '../lib/stats';

export const revalidate = 3600;

export default async function Home() {
  const data = await getClubData();
  const { matches, teams, announcements, tables, categories, competitions } = data;
  const scorers = leaderboard(clubPlayers(data), player => player.total.goals, 5);
  const { upcoming } = homeSchedule(matches);
  const finished = finishedOf(matches);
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

  // Una fila por equipo: dónde está en su liga, cómo llega y qué le toca.
  const teamRows: TeamRow[] = teams.map(team => {
    const own = matches.filter(match => match.teamId === team.id);
    const stats = teamStats(own);
    const competition = competitions.find(item => item.id === team.competitionId);
    const standing = tables.find(table => table.competitionId === team.competitionId)?.rows.find(row => row.teamId === team.id);
    return {
      team,
      competition: [competition?.name, competition?.groupName].filter(Boolean).join(' · '),
      position: standing?.position,
      points: standing?.points ?? (stats.played ? stats.points : undefined),
      played: stats.played,
      form: stats.form.slice(-5),
      last: finished.filter(match => match.teamId === team.id).at(-1),
      next: upcoming.find(match => match.teamId === team.id),
    };
  });

  const teamName = (id: string) => teams.find(team => team.id === id)?.name ?? '';
  const porraUpcoming: PorraMatch[] = weekend.slice(0, 6).map(match => ({
    id: match.id, teamName: teamName(match.teamId), rival: match.clubSide === 'home' ? match.away : match.home, home: match.clubSide === 'home', date: match.date,
  }));
  const porraResults: Record<string, { result: FormResult; label: string }> = Object.fromEntries(finished.slice(-150).map(match => {
    const { own, rival } = goalsOf(match);
    return [match.id, { result: resultFor(match)!, label: `${teamName(match.teamId)} ${own}-${rival}` }];
  }));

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

    <Band align="left" eyebrow={agenda.length ? `${agenda.length} partidos · ${atHome} en casa` : 'Agenda'} title="Esta" accent="semana"
      action={{ href: '/partidos', label: 'Agenda completa' }} className={boardStyles.band}>
      <FavoriteMatches matches={upcoming} teams={teams} />
      <FixtureBoard matches={agenda} teams={teams} categories={categories} />
    </Band>

    <Band tone="paper" align="left" eyebrow={`Temporada ${season} · ${teams.length} equipos`} title="Todos" accent="los equipos"
      action={{ href: '/clasificaciones', label: 'Clasificaciones' }} className={boardStyles.band}>
      <TeamBoard rows={teamRows} categories={categories} />
    </Band>

    {firstTeam && <Band tone="dark" align="left" eyebrow={[firstCompetition?.name, firstCompetition?.groupName].filter(Boolean).join(' · ')} title={firstTeam.name} accent="jornada a jornada"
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

    {porraUpcoming.length > 0 && <Band tone="dark" align="left" eyebrow="Para toda la familia" title="Juega a" accent="la porra" className={boardStyles.band}>
      <div className="narrow"><Porra upcoming={porraUpcoming} results={porraResults} /></div>
    </Band>}
  </>;
}
