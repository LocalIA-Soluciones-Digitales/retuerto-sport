import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, GitCompareArrows } from 'lucide-react';
import { FormBadges, Heading, MatchCard, MatchGrid, MatchList, ScorersTable, Standings, StatTiles } from '../../../../components/content';
import { Bars, Crest, Dorsal, LeaderCards, Roster, teamLeaders } from '../../../../components/players';
import { LeagueRounds } from '../../../../components/league-rounds';
import { Favorite } from '../../../../components/preferences';
import { BadgeList, CalendarButton, GoalsChart, PointsChart, ResultBar, SeasonStrip } from '../../../../components/visual';
import { badges, timeline } from '../../../../lib/insights';
import { getClubData } from '../../../../lib/club';
import { dateLabel } from '../../../../lib/dates';
import { categories as categoryInfo } from '../../../../lib/fvf/teams';
import type { ClubData, Team } from '../../../../lib/models';
import { appearanceRows, clubPlayers, derived, goalBuckets, playerUrl, type ClubPlayer } from '../../../../lib/players';
import { byDate, isFinished, isUpcoming, undated } from '../../../../lib/schedule';
import { pageMetadata } from '../../../../lib/site';
import { average, formLabel, goalsOf, resultFor, teamStats } from '../../../../lib/stats';

export const revalidate = 3600;

type Props = { params: Promise<{ section: string; slug: string }> };
async function load(params: Props['params']) {
  const { section, slug } = await params;
  const data = await getClubData();
  if (section === 'equipos') {
    const team = data.teams.find(item => item.id === slug);
    if (team) return { kind: 'team' as const, data, team };
  }
  if (section === 'jugadores') {
    const player = clubPlayers(data).find(item => item.id === decodeURIComponent(slug));
    if (player) return { kind: 'player' as const, data, player };
  }
  if (section === 'anuncios') {
    const announcement = data.announcements.find(item => item.slug === slug);
    if (announcement) return { kind: 'announcement' as const, announcement };
  }
  notFound();
}
/** Fichas de jugadores fuera de los buscadores. */
const noIndex = { index: false, follow: false } as const;

export async function generateMetadata({ params }: Props) {
  const item = await load(params);
  if (item.kind === 'team') return pageMetadata({ title: item.team.name, description: `Partidos, clasificación, plantilla y estadísticas de ${item.team.name} del Retuerto Sport.`, path: `/equipos/${item.team.id}` });
  if (item.kind === 'player') return { ...pageMetadata({ title: item.player.name, description: `Estadísticas de ${item.player.name} (${item.player.team.name}) en el Retuerto Sport.`, path: playerUrl(item.player.id), type: 'profile' }), robots: noIndex };
  const { announcement } = item;
  return pageMetadata({ title: announcement.title, description: announcement.excerpt, path: `/anuncios/${announcement.slug}`, type: 'article', publishedTime: announcement.date });
}
export async function generateStaticParams() {
  const data = await getClubData();
  return [
    ...data.teams.map(item => ({ section: 'equipos', slug: item.id })),
    ...clubPlayers(data).map(item => ({ section: 'jugadores', slug: item.id })),
    ...data.announcements.map(item => ({ section: 'anuncios', slug: item.slug })),
  ];
}

const matchMinutes = (team: Team) => categoryInfo.find(item => item.id === team.categoryId)?.matchMinutes ?? 90;

function PlayerDetail({ data, player }: { data: ClubData; player: ClubPlayer }) {
  const { total } = player;
  const extra = derived(total);
  const appearances = player.stats.flatMap(stat => stat.appearances);
  const rows = appearanceRows(player.stats, data.matches, data.teams);
  const buckets = goalBuckets(appearances, matchMinutes(player.team));
  const goalMatches = appearances.filter(item => item.goals > 0).length;
  return <>
    <Link className="back" href={`/equipos/${player.team.id}#plantilla`}><ArrowLeft size={17} /> {player.team.name}</Link>
    <div className="player-hero">
      <Dorsal number={player.number} size="lg" />
      <div>
        <h1>{player.name}</h1>
        <p>{player.teams.map((team, index) => <span key={team.id}>{index > 0 && ' · '}<Link href={`/equipos/${team.id}`}>{team.name}</Link></span>)} · temporada {data.seasons[0]?.name}</p>
      </div>
      <Link className="button primary" href={`/comparar?j=${encodeURIComponent(player.id)}`}><GitCompareArrows size={16} /> Comparar</Link>
    </div>

    <section className="block">
      <StatTiles items={[
        ['Partidos', total.played, `${total.starts} de titular · ${total.subIn} desde el banquillo`],
        ['Minutos', total.minutes, `${extra.minutesPerMatch} por partido`],
        ['Goles', total.goals, total.penaltyGoals ? `${total.penaltyGoals} de penalti` : goalMatches ? `marcó en ${goalMatches} partidos` : 'Sin goles todavía'],
        ['Cada cuánto marca', extra.minutesPerGoal ? `${extra.minutesPerGoal}′` : '–', extra.minutesPerGoal ? 'minutos por gol' : 'Sin goles'],
        ['Convocatorias', total.called, `titular en el ${Math.round(extra.startRate * 100)} %`],
        ['Goles cada 90′', extra.goalsPer90.toLocaleString('es-ES', { maximumFractionDigits: 2 })],
        ['Amarillas', total.yellow],
        ['Rojas', total.red],
      ]} />
    </section>

    {buckets.some(item => item.goals > 0) && <section className="block"><Heading title="¿Cuándo marca?" /><div className="panel"><Bars items={buckets.map(item => ({ label: item.label, value: item.goals }))} /><p className="note">Goles por tramos de 15 minutos, según el minuto del acta.</p></div></section>}

    <section className="block">
      <Heading title="Partido a partido" />
      {rows.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Partido a partido"><table className="log">
        <thead><tr><th scope="col">Fecha</th><th scope="col">Rival</th><th scope="col">Resultado</th><th scope="col">Rol</th><th scope="col" title="Minutos aproximados">Min.</th><th scope="col">Goles</th><th scope="col">Tarjetas</th></tr></thead>
        <tbody>{rows.map(({ appearance, match, team }) => {
          const result = match ? resultFor(match) : null;
          const goals = match ? goalsOf(match) : null;
          const rival = match ? (match.clubSide === 'home' ? match.away : match.home) : '–';
          return <tr key={`${team?.id}-${appearance.matchId}`}>
            <td>{match?.date ? dateLabel(match.date, { day: 'numeric', month: 'short' }) : '–'}</td>
            <th scope="row"><span className="log-rival"><Crest name={rival} size={24} />{match ? (match.clubSide === 'home' ? 'vs ' : 'en ') : ''}{rival}</span></th>
            <td>{result && goals ? <span className={`status result-${result}`}>{goals.own}-{goals.rival}</span> : '–'}</td>
            <td>{appearance.started ? 'Titular' : appearance.minutes > 0 ? 'Suplente' : 'Sin jugar'}</td>
            <td>{appearance.minutes}</td>
            <td>{appearance.goals ? <strong>{appearance.goals} <small>({appearance.goalMinutes.map(minute => `${minute}′`).join(', ')})</small></strong> : '–'}</td>
            <td>{appearance.yellow > 0 && <span className="card yellow">{appearance.yellow}</span>} {appearance.red > 0 && <span className="card red">{appearance.red}</span>}</td>
          </tr>;
        })}</tbody>
      </table></div> : <p className="empty">Todavía no hay partidos registrados.</p>}
      <p className="note">Datos calculados a partir de las actas de la Federación Vizcaína de Fútbol. Los minutos son aproximados.</p>
    </section>

    {player.stats.length > 1 && <section className="block"><Heading title="Por equipo" />
      <div className="table-wrap"><table><thead><tr><th scope="col">Equipo</th><th scope="col">PJ</th><th scope="col">Min.</th><th scope="col">Goles</th></tr></thead>
        <tbody>{player.stats.map(stat => <tr key={stat.teamId}><th scope="row"><Link href={`/equipos/${stat.teamId}`}>{data.teams.find(team => team.id === stat.teamId)?.name}</Link></th><td>{stat.starts + stat.subIn}</td><td>{stat.minutes}</td><td>{stat.goals}</td></tr>)}</tbody>
      </table></div></section>}
  </>;
}

export default async function Detail({ params }: Props) {
  const item = await load(params);
  if (item.kind === 'announcement') {
    const { announcement } = item;
    return <><Link className="back" href="/anuncios"><ArrowLeft size={17} /> Anuncios</Link>
      <article className="article panel">
        <div className="news-meta">{announcement.category} · {dateLabel(announcement.date, { dateStyle: 'long' })}</div>
        <h1>{announcement.title}</h1>
        {announcement.excerpt && <p className="excerpt">{announcement.excerpt}</p>}
        <div className="prose" dangerouslySetInnerHTML={{ __html: announcement.html }} />
      </article></>;
  }
  if (item.kind === 'player') return <PlayerDetail data={item.data} player={item.player} />;

  const { data, team } = item;
  const competition = data.competitions.find(row => row.id === team.competitionId);
  const matches = data.matches.filter(match => match.teamId === team.id);
  const finished = matches.filter(isFinished).sort((a, b) => byDate(b, a));
  // Por jugar (con fecha futura) y, al final, los que aún no tienen fecha. Nunca partidos ya pasados.
  const pending = matches.filter(match => isUpcoming(match) || undated(match)).sort(byDate);
  const next = pending.find(match => isUpcoming(match));
  const later = pending.filter(match => match !== next);
  // Ya pasados sin marcador: pendientes de que la federación publique el resultado, o aplazados.
  const noResult = matches.filter(match => !isFinished(match) && !pending.includes(match)).sort((a, b) => byDate(b, a));
  const stats = teamStats(matches);
  const table = data.tables.find(row => row.competitionId === team.competitionId);
  const row = table?.rows.find(entry => entry.teamId === team.id);
  const players = data.players.filter(player => player.teamId === team.id)
    .sort((a, b) => (b.starts + b.subIn) - (a.starts + a.subIn) || b.minutes - a.minutes);
  const scorers = data.scorers.filter(scorer => scorer.competitionId === team.competitionId);
  const leagueResults = (data.results ?? []).filter(result => result.competitionId === team.competitionId);
  const groupTop = scorers.slice(0, 10);
  const caption = [competition?.name, competition?.groupName].filter(Boolean).join(' · ');
  const fvfLink = team.fvf && competition?.fvf
    ? `https://www.fvf-bff.eus/pnfg/NPcd/NFG_VisCompeticiones_Grupo?cod_primaria=1000123&codequipo=${team.fvf.teamCode}&codgrupo=${competition.fvf.groupCode}`
    : null;
  const best = stats.biggestWin ? goalsOf(stats.biggestWin) : null;
  const line = timeline(matches);
  const medals = badges(matches, stats);
  const teamGoals = goalBuckets(players.flatMap(player => player.appearances), matchMinutes(team));
  const hasGoalMinutes = teamGoals.some(bucket => bucket.goals > 0);

  return <><Link className="back" href="/equipos"><ArrowLeft size={17} /> Equipos</Link>
    <div className="page-intro detail-intro"><div><h1>{team.name}</h1><p>{caption || 'Competición por confirmar'}</p></div><div className="detail-actions">{pending.some(match => match.date) && <CalendarButton team={team} />}<Favorite team={team} /></div></div>

    <nav className="subnav" aria-label="Secciones del equipo">
      <a href="#resumen">Resumen</a>{line.length > 0 && <a href="#temporada">Temporada</a>}<a href="#partidos">Partidos</a>{team.playerStats && <a href="#plantilla">Plantilla</a>}<a href="#clasificacion">Clasificación</a>{leagueResults.length > 0 && <a href="#jornadas">Jornadas</a>}
    </nav>

    <section className="block anchor" id="resumen">
      <StatTiles items={[
        ['Clasificación', row ? `${row.position}º` : '–', row ? `${row.points} puntos` : 'Sin clasificación'],
        ['Partidos', stats.played, `${stats.won} V · ${stats.drawn} E · ${stats.lost} D`],
        ['Goles', `${stats.goalsFor}–${stats.goalsAgainst}`, `${average(stats.goalsFor, stats.played)} a favor por partido`],
        ['En casa', `${stats.home.won}-${stats.home.drawn}-${stats.home.lost}`, 'V-E-D'],
        ['Fuera', `${stats.away.won}-${stats.away.drawn}-${stats.away.lost}`, 'V-E-D'],
        ['Porterías a cero', stats.cleanSheets],
        ...(stats.streak ? [['Racha', `${stats.streak.count} × ${formLabel[stats.streak.result].toLowerCase()}`] as [string, string]] : []),
        ...(stats.biggestWin && best ? [['Mayor victoria', `${best.own}-${best.rival}`, stats.biggestWin.clubSide === 'home' ? `vs ${stats.biggestWin.away}` : `en ${stats.biggestWin.home}`] as [string, string, string]] : []),
      ]} />
      {stats.form.length > 0 && <p className="form-line">Últimos partidos: <FormBadges form={stats.form} /></p>}
    </section>

    {line.length > 0 && <section className="block anchor" id="temporada">
      <Heading title="La temporada de un vistazo" />
      <SeasonStrip points={line} />
      <div className="chart-grid">
        <PointsChart points={line} />
        <GoalsChart points={line} />
      </div>
      <div className="split panel">
        <div><h3 className="panel-title">En casa</h3><ResultBar won={stats.home.won} drawn={stats.home.drawn} lost={stats.home.lost} labels /></div>
        <div><h3 className="panel-title">Fuera</h3><ResultBar won={stats.away.won} drawn={stats.away.drawn} lost={stats.away.lost} labels /></div>
      </div>
    </section>}

    {stats.played > 0 && <section className="block"><Heading title="Logros del equipo" />
      <BadgeList items={medals} empty="Todavía no hay logros. ¡El primero está a la vuelta de la esquina!" />
    </section>}

    {next && <section className="block"><Heading title="Próximo partido" /><div className="match-grid"><MatchCard match={next} showTeam={false} /></div></section>}
    <section className="block anchor" id="partidos"><Heading title="Resultados" href={`/partidos?estado=resultados&equipo=${team.id}`} action="Ver en la agenda" /><MatchGrid matches={finished} teams={data.teams} showTeam={false} empty="Todavía no hay resultados." />
      {noResult.length > 0 && <><h3 className="panel-title block-sm">Sin resultado publicado</h3><p className="note">Partidos ya pasados de los que la federación todavía no ha publicado el marcador (o que se aplazaron). Se actualizan solos.</p><MatchList matches={noResult} teams={[]} /></>}</section>
    <section className="block"><Heading title="Calendario" />{later.length ? <MatchList matches={later} teams={[]} /> : <p className="empty">{next ? 'No hay más partidos publicados por ahora.' : 'No hay partidos publicados por jugar. La federación suele publicar los horarios a mitad de semana.'}</p>}</section>

    {team.playerStats && <section className="block anchor" id="plantilla">
      <Heading title="Plantilla" href={players.length > 1 ? `/comparar?j=${players.slice(0, 2).map(player => player.playerId).join(',')}` : undefined} action="Comparar jugadores" />
      <LeaderCards items={teamLeaders(players)} />
      <Roster players={players} />
      {hasGoalMinutes && <div className="panel block-sm"><h3 className="panel-title">¿Cuándo marca el equipo?</h3><Bars items={teamGoals.map(bucket => ({ label: bucket.label, value: bucket.goals }))} /></div>}
      <p className="note">Datos calculados a partir de las actas de la federación. Los minutos son aproximados (se calculan con los cambios y expulsiones del acta).</p>
    </section>}

    <section className="block anchor" id="clasificacion"><Heading title="Clasificación" /><Standings caption={caption || 'Clasificación'} rows={table?.rows ?? []} /></section>
    {leagueResults.length > 0 && <section className="block anchor" id="jornadas"><Heading title="Jornadas de la liga" /><LeagueRounds results={leagueResults} caption={caption || 'Liga'} /></section>}
    {team.playerStats && groupTop.length > 0 && <section className="block"><Heading title="Goleadores del grupo" /><ScorersTable scorers={groupTop} caption={caption} /></section>}

    {fvfLink && <p className="note"><a className="external" href={fvfLink}>Ficha del equipo en la Federación Vizcaína de Fútbol <ArrowUpRight size={14} /></a></p>}
  </>;
}
