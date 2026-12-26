import Link from 'next/link';
import { ArrowDown, BarChart3, CalendarCheck, CalendarDays, Trophy } from 'lucide-react';
import { AnnouncementGrid, FormBadges, MatchCard, MatchList } from '../components/content';
import { ClubMark } from '../components/club-mark';
import { ArrowLink, Band, Marquee } from '../components/editorial';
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

  const teamName = (id: string) => teams.find(team => team.id === id)?.name ?? '';
  const porraUpcoming: PorraMatch[] = weekend.slice(0, 6).map(match => ({
    id: match.id, teamName: teamName(match.teamId), rival: match.clubSide === 'home' ? match.away : match.home, home: match.clubSide === 'home', date: match.date,
  }));
  const porraResults: Record<string, { result: FormResult; label: string }> = Object.fromEntries(finished.slice(-150).map(match => {
    const { own, rival } = goalsOf(match);
    return [match.id, { result: resultFor(match)!, label: `${teamName(match.teamId)} ${own}-${rival}` }];
  }));
  const usedCategories = categories.filter(category => teams.some(team => team.categoryId === category.id)).map(category => category.name);

  return <>
    <ResultsTicker matches={finished.slice(-16).reverse()} teams={teams} />

    <section className="hero-full" style={{ '--hero-photo': `url("${heroImage}")` } as React.CSSProperties}>
      <div className="hero-full-inner">
        <div className="hero-copy">
          <p className="band-eyebrow hero-eyebrow">{crest && <ClubMark crest={crest.src} size={30} />} Barakaldo · Bizkaia · Temporada {season}</p>
          <h1>Retuerto Sport <em>somos cantera.</em></h1>
          <p className="hero-lead">Partidos, resultados, clasificaciones y estadísticas de todos nuestros equipos, del primer equipo a los benjamines.</p>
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
      <a href="#temporada" className="scroll-cue"><span>Descubre</span><ArrowDown size={16} aria-hidden /></a>
    </section>

    <section className="band band-dark fade-light marquee-band" aria-label="Nuestras categorías">
      <Marquee rows={[usedCategories.length ? usedCategories : ['Aficionados', 'Juveniles', 'Cadetes', 'Infantiles', 'Alevines', 'Benjamines'], ['Somos cantera', 'Barakaldo', 'Retuerto', 'Ibarreta']]} />
    </section>

    {club.played > 0 && <Band id="temporada" eyebrow={`La temporada ${season}`} title="El club" accent="en cifras" watermark="RETUERTO">
      <dl className="figures">
        <div><dt>Partidos jugados</dt><dd><CountUp value={club.played} /></dd><small>{teams.length} equipos</small></div>
        <div><dt>Victorias</dt><dd><CountUp value={club.won} /></dd><small>{percent(club.won, club.played)} de los partidos</small></div>
        <div><dt>Goles marcados</dt><dd><CountUp value={club.goalsFor} /></dd><small>{(club.goalsFor / club.played).toLocaleString('es-ES', { maximumFractionDigits: 1 })} por partido</small></div>
        <div><dt>Porterías a cero</dt><dd><CountUp value={club.cleanSheets} /></dd><small>{percent(club.cleanSheets, club.played)} de los partidos</small></div>
      </dl>
      <div className="figures-bar"><ResultBar won={club.won} drawn={club.drawn} lost={club.lost} labels /></div>
      <nav className="quick-links" aria-label="Accesos rápidos">
        <Link href="/partidos"><CalendarDays size={20} aria-hidden /><span>Agenda</span></Link>
        <Link href="/partidos?estado=resultados"><CalendarCheck size={20} aria-hidden /><span>Resultados</span></Link>
        <Link href="/clasificaciones"><Trophy size={20} aria-hidden /><span>Clasificaciones</span></Link>
        <Link href="/estadisticas"><BarChart3 size={20} aria-hidden /><span>Estadísticas</span></Link>
      </nav>
    </Band>}

    {featured.length > 0 && <Band tone="paper" eyebrow="Actualidad" title="Anuncios" accent="del club" action={{ href: '/anuncios', label: 'Todos los anuncios' }}>
      <AnnouncementGrid announcements={featured} />
    </Band>}

    <div className="band band-light band-tight"><div className="band-inner"><FavoriteMatches matches={upcoming} teams={teams} /></div></div>

    <Band tone="photo" photo="/campo.webp" eyebrow={weekend.length ? `${weekend.length} partidos · ${atHome} en casa · ${new Set(weekend.map(match => match.teamId)).size} equipos` : 'Próximos partidos'}
      title="Este fin" accent="de semana" className="band-agenda">
      <div className="sheet">
        <MatchList matches={weekend.length ? weekend : upcoming.slice(0, 8)} teams={teams} />
        <div className="sheet-foot"><ArrowLink href="/partidos">Agenda completa</ArrowLink></div>
      </div>
    </Band>

    {porraUpcoming.length > 0 && <Band tone="dark" fade="light" eyebrow="Para toda la familia" title="Juega a" accent="la porra">
      <div className="narrow"><Porra upcoming={porraUpcoming} results={porraResults} /></div>
    </Band>}

    {recent.length > 0 && <Band eyebrow="Jornada a jornada" title="Últimos" accent="resultados" action={{ href: '/partidos?estado=resultados', label: 'Todos los resultados' }}>
      <div className="card-row" tabIndex={0} role="region" aria-label="Últimos resultados">{recent.map(match => <MatchCard key={match.id} match={match} team={teams.find(team => team.id === match.teamId)} />)}</div>
    </Band>}

    {facts.length > 0 && <Band tone="paper" eyebrow="Curiosidades" title="¿Sabías" accent="que…?" action={{ href: '/estadisticas', label: 'Más estadísticas' }}>
      <FactCards facts={facts} />
    </Band>}

    {firstTeam && <Band tone="dark" fade="light" eyebrow={[firstCompetition?.name, firstCompetition?.groupName].filter(Boolean).join(' · ')} title={firstTeam.name} accent="jornada a jornada" watermark="1º EQUIPO"
      action={{ href: `/equipos/${firstTeam.id}`, label: 'Ver el equipo' }}>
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

    {scorers.length > 0 && <Band eyebrow="Los que más marcan" title="Goleadores" accent="del club" action={{ href: '/estadisticas', label: 'Ver los rankings' }}>
      <ol className="ranking narrow">{scorers.map((player, index) => <li key={player.id}>
        <span className={index < 3 ? `rank rank-${index + 1}` : 'rank'}>{index + 1}</span>
        <Link href={playerUrl(player.id)} className="ranking-name"><strong>{player.name}</strong><small>{player.team.name}</small></Link>
        <Dorsal number={player.number} />
        <span className="ranking-value">{player.total.goals}<small> goles</small></span>
      </li>)}</ol>
    </Band>}

    <Band tone="paper" eyebrow={`${teams.length} equipos`} title="Colecciona a" accent="toda la cantera" watermark="CANTERA" action={{ href: '/equipos', label: 'Ver los equipos' }}>
      <div className="cromo-grid">{[...summaries].sort((a, b) => (categories.find(c => c.id === a.team.categoryId)?.order ?? 9) - (categories.find(c => c.id === b.team.categoryId)?.order ?? 9)).map(item =>
        <TeamCromo key={item.team.id} summary={item} categories={categories} crest={crest?.src ?? null}
          badgeCount={badges(matches.filter(match => match.teamId === item.team.id), item.stats).length} />)}</div>
    </Band>

    <Band tone="photo" photo={heroImage} eyebrow="Toda la información del club" title="Sigue a" accent="tu equipo" className="band-closing">
      <div className="closing-links">
        <ArrowLink href="/clasificaciones" variant="light">Clasificaciones</ArrowLink>
        <ArrowLink href="/estadisticas" variant="light">Estadísticas</ArrowLink>
        <ArrowLink href="/ajustes" variant="solid">Instalar la app</ArrowLink>
      </div>
    </Band>
  </>;
}
