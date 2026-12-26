import Link from 'next/link';
import { ArrowRight, BarChart3, CalendarCheck, CalendarDays, MapPin, Trophy } from 'lucide-react';
import { AnnouncementGrid, FormBadges, Heading, MatchCard, MatchList } from '../components/content';
import { ClubMark } from '../components/club-mark';
import { Countdown, CountUp, Porra, type PorraMatch } from '../components/live';
import { FavoriteMatches } from '../components/preferences';
import { Dorsal } from '../components/players';
import { CalendarButton, FactCards, MatchdayCard, PointsChart, ResultBar, ResultsTicker, SeasonStrip, TeamCromo } from '../components/visual';
import { isExpired } from '../lib/announcements';
import { crest, heroPhoto } from '../lib/branding';
import { getClubData } from '../lib/club';
import { badges, finishedOf, funFacts, teamSummaries, timeline, weekendMatches } from '../lib/insights';
import type { FormResult } from '../lib/models';
import { clubPlayers, leaderboard, playerUrl } from '../lib/players';
import { homeSchedule } from '../lib/schedule';
import { goalsOf, percent, resultFor, teamStats } from '../lib/stats';

export const revalidate = 3600;

export default async function Home() {
  const data = await getClubData();
  const { matches, teams, announcements, tables, categories, competitions } = data;
  const scorers = leaderboard(clubPlayers(data), player => player.total.goals, 5);
  const { upcoming, recent } = homeSchedule(matches);
  const finished = finishedOf(matches);
  const club = teamStats(matches);
  const summaries = teamSummaries(data);
  const facts = funFacts(data);
  const weekend = weekendMatches(matches);
  const atHome = weekend.filter(match => match.clubSide === 'home').length;

  const firstTeam = teams.find(team => team.id === 'primer-equipo') ?? teams[0];
  const firstRow = firstTeam && tables.find(table => table.competitionId === firstTeam.competitionId)?.rows.find(row => row.teamId === firstTeam.id);
  const firstMatches = firstTeam ? matches.filter(match => match.teamId === firstTeam.id) : [];
  const firstStats = teamStats(firstMatches);
  const firstLine = timeline(firstMatches);
  const firstCompetition = firstTeam && competitions.find(item => item.id === firstTeam.competitionId);
  const heroMatch = (firstTeam && upcoming.find(match => match.teamId === firstTeam.id && match.date)) ?? upcoming.find(match => match.date);
  const heroTeam = heroMatch && teams.find(team => team.id === heroMatch.teamId);
  const featured = announcements.filter(item => !isExpired(item)).slice(0, 3);

  const teamName = (id: string) => teams.find(team => team.id === id)?.name ?? '';
  const porraUpcoming: PorraMatch[] = weekend.slice(0, 6).map(match => ({
    id: match.id, teamName: teamName(match.teamId), rival: match.clubSide === 'home' ? match.away : match.home, home: match.clubSide === 'home', date: match.date,
  }));
  const porraResults: Record<string, { result: FormResult; label: string }> = Object.fromEntries(finished.slice(-150).map(match => {
    const { own, rival } = goalsOf(match);
    return [match.id, { result: resultFor(match)!, label: `${teamName(match.teamId)} ${own}-${rival}` }];
  }));

  return <>
    <ResultsTicker matches={finished.slice(-16).reverse()} teams={teams} />

    <section
      className={heroPhoto ? 'hero hero-ibarreta' : 'hero'}
      style={heroPhoto ? { backgroundImage: `var(--ibarreta-overlay), url("${heroPhoto.src}"), url('/campo.webp')` } : undefined}
    >
      <div className="hero-grid">
        <div className="hero-content">
          <div className="hero-location">{crest ? <ClubMark crest={crest.src} size={38} /> : <MapPin size={15} />} BARAKALDO, BIZKAIA</div>
          <h1>RETUERTO<br />SPORT<span>.</span></h1>
          <p>Partidos, resultados, cromos, logros y estadísticas de todos nuestros equipos, del primer equipo a los benjamines.</p>
          <div className="hero-actions"><Link className="button primary" href="/partidos"><CalendarDays size={17} /> Agenda de partidos <ArrowRight size={16} /></Link><Link className="button secondary" href="/equipos">Nuestros equipos <ArrowRight size={16} /></Link></div>
        </div>
        {heroMatch && heroMatch.date && <div className="hero-matchday">
          <MatchdayCard match={heroMatch} team={heroTeam}><Countdown date={heroMatch.date} /></MatchdayCard>
          {heroTeam && <CalendarButton team={heroTeam} />}
        </div>}
      </div>
    </section>

    <nav className="quick" aria-label="Accesos rápidos">
      <Link href="/partidos"><CalendarDays size={22} aria-hidden /><span>Agenda</span></Link>
      <Link href="/partidos?estado=resultados"><CalendarCheck size={22} aria-hidden /><span>Resultados</span></Link>
      <Link href="/estadisticas"><BarChart3 size={22} aria-hidden /><span>Estadísticas</span></Link>
      <Link href="/equipos"><Trophy size={22} aria-hidden /><span>Cromos</span></Link>
    </nav>

    {club.played > 0 && <section className="numbers" aria-label="El club en cifras">
      <div className="numbers-head"><h2>El club en cifras</h2><p>Temporada {data.seasons[0]?.name} · {teams.length} equipos</p></div>
      <dl className="numbers-grid">
        <div><dt>Partidos jugados</dt><dd><CountUp value={club.played} /></dd></div>
        <div><dt>Victorias</dt><dd><CountUp value={club.won} /></dd><small>{percent(club.won, club.played)} de los partidos</small></div>
        <div><dt>Goles marcados</dt><dd><CountUp value={club.goalsFor} /></dd><small>{(club.goalsFor / club.played).toLocaleString('es-ES', { maximumFractionDigits: 1 })} por partido</small></div>
        <div><dt>Porterías a cero</dt><dd><CountUp value={club.cleanSheets} /></dd></div>
      </dl>
      <ResultBar won={club.won} drawn={club.drawn} lost={club.lost} labels />
    </section>}

    {featured.length > 0 && <section className="block"><Heading title="Anuncios" href="/anuncios" action="Todos los anuncios" /><AnnouncementGrid announcements={featured} /></section>}

    <FavoriteMatches matches={upcoming} teams={teams} />

    <div className="home-columns">
      <section className="block">
        <Heading title="Este fin de semana" href="/partidos" action="Agenda completa" />
        {weekend.length > 0 && <p className="weekend-summary"><span><b>{weekend.length}</b> partidos</span><span><b>{atHome}</b> en casa</span><span><b>{new Set(weekend.map(match => match.teamId)).size}</b> equipos</span></p>}
        <MatchList matches={weekend.length ? weekend : upcoming.slice(0, 8)} teams={teams} />
      </section>
      <section className="block">
        <Heading title="Juega a la porra" />
        <Porra upcoming={porraUpcoming} results={porraResults} />
      </section>
    </div>

    {facts.length > 0 && <section className="block"><Heading title="¿Sabías que…?" href="/estadisticas" action="Más estadísticas" /><FactCards facts={facts} /></section>}

    {recent.length > 0 && <section className="block"><Heading title="Últimos resultados" href="/partidos?estado=resultados" action="Todos" />
      <div className="card-row" tabIndex={0} role="region" aria-label="Últimos resultados">{recent.map(match => <MatchCard key={match.id} match={match} team={teams.find(team => team.id === match.teamId)} />)}</div>
    </section>}


    {firstTeam && <section className="block">
      <Heading title={firstTeam.name} href={`/equipos/${firstTeam.id}`} action="Ver equipo" />
      <div className="first-team">
        <div className="panel first-team-summary">
          <p className="eyebrow">{firstCompetition?.name}{firstCompetition?.groupName ? ` · ${firstCompetition.groupName}` : ''}</p>
          {firstRow
            ? <p className="big-number">{firstRow.position}º<small> · {firstRow.points} puntos</small></p>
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
    </section>}

    {scorers.length > 0 && <section className="block"><Heading title="Goleadores del club" href="/estadisticas" action="Rankings" />
      <ol className="ranking panel">{scorers.map((player, index) => <li key={player.id}>
        <span className={index < 3 ? `rank rank-${index + 1}` : 'rank'}>{index + 1}</span>
        <Link href={playerUrl(player.id)} className="ranking-name"><strong>{player.name}</strong><small>{player.team.name}</small></Link>
        <Dorsal number={player.number} />
        <span className="ranking-value">{player.total.goals}<small> goles</small></span>
      </li>)}</ol>
    </section>}

    <section className="block"><Heading title="Colecciona a toda la cantera" href="/equipos" action="Ver equipos" />
      <div className="cromo-grid">{[...summaries].sort((a, b) => (categories.find(c => c.id === a.team.categoryId)?.order ?? 9) - (categories.find(c => c.id === b.team.categoryId)?.order ?? 9)).map(item =>
        <TeamCromo key={item.team.id} summary={item} categories={categories} crest={crest?.src ?? null}
          badgeCount={badges(matches.filter(match => match.teamId === item.team.id), item.stats).length} />)}</div>
    </section>
    <div className="link-row">
      <Link className="standings-link" href="/clasificaciones"><Trophy size={19} /> Clasificaciones <ArrowRight size={16} /></Link>
      <Link className="standings-link" href="/estadisticas"><BarChart3 size={19} /> Estadísticas del club <ArrowRight size={16} /></Link>
    </div>
  </>;
}
