import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Bell, CalendarPlus, GitCompareArrows } from 'lucide-react';
import { Heading } from '../../../../components/content';
import { standingZones, zoneFor, zoneLabels } from '../../../../lib/standing-zones';
import { FormCard, MatchRows, MiniStandings, NextMatchCard } from '../../../../components/team-hub';
import { UntilKickoff } from '../../../../components/use-now';
import { PlayerStatDetail } from '../../../../components/player-stat-detail';
import { PlayerBack } from '../../../../components/detail-back';
import { matchUrl } from '../../../../lib/match-detail';
import { TeamTabs } from '../../../../components/team-tabs';
import { EvolutionChart, GoalEvolutionChart, Gauge, GoalBars, HomeAway, PointsBlocks, Records, ResultStrip, ScorerList, type RecordItem } from '../../../../components/team-stats';
import ts from '../../../../components/team-stats.module.css';
import { currentRun, evolution, pointsBlocks, records, sideSummary, teamScorers } from '../../../../lib/team-stats';
import hub from '../../../../components/team-hub.module.css';
import profile from '../../../../components/player-profile.module.css';
import { teamGroups } from '../../../../lib/team-groups';
import { TeamSwitcher } from '../../../../components/team-switcher';
import { Bars, Crest, LeaderCards, teamLeaders } from '../../../../components/players';
import { Squad } from '../../../../components/squad';
import { playerPhotos } from '../../../../lib/player-photos';
import { leagueSchedule } from '../../../../lib/league-schedule';
import { LeagueRounds } from '../../../../components/league-rounds';
import { Favorite } from '../../../../components/preferences';
import { BadgeList } from '../../../../components/visual';
import { badges, timeline } from '../../../../lib/insights';
import { getClubData } from '../../../../lib/club';
import { getNoticias } from '../../../../lib/noticias';
import { leagueMatchLinks, lineupFor } from '../../../../lib/match-detail';
import { MatchDetail } from './match';
import { NewsArticle } from '../../../../components/news';
import { dateLabel } from '../../../../lib/dates';
import { categories as categoryInfo } from '../../../../lib/fvf/teams';
import type { ClubData, Team } from '../../../../lib/models';
import { appearanceRows, clubPlayers, derived, goalBuckets, playerUrl, type ClubPlayer } from '../../../../lib/players';
import { byDate, isFinished, isNext, isUpcoming, undated } from '../../../../lib/schedule';
import { pageMetadata } from '../../../../lib/site';
import { average, goalsOf, percent, resultFor, teamStats } from '../../../../lib/stats';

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
  if (section === 'partidos') {
    const match = data.matches.find(item => item.id === decodeURIComponent(slug));
    const team = match && data.teams.find(item => item.id === match.teamId);
    if (match && team) return { kind: 'match' as const, data, match, team };
  }
  if (section === 'anuncios') {
    const noticias = await getNoticias();
    const announcement = noticias.find(item => item.slug === slug);
    if (announcement) return { kind: 'announcement' as const, announcement, noticias, data };
  }
  notFound();
}
/** Fichas de jugadores fuera de los buscadores. */
const noIndex = { index: false, follow: false } as const;

export async function generateMetadata({ params }: Props) {
  const item = await load(params);
  if (item.kind === 'team') return pageMetadata({ title: item.team.name, description: `Partidos, clasificación, plantilla y estadísticas de ${item.team.name} del Retuerto Sport.`, path: `/equipos/${item.team.id}` });
  if (item.kind === 'match') {
    const { match, team } = item;
    const score = match.score ? ` ${match.score.home}-${match.score.away}` : '';
    return { ...pageMetadata({ title: `${match.home}${score ? score : ' vs'} ${match.away}`, description: `${team.name}, jornada ${match.round}: alineación, goles, tarjetas y cambios del ${match.home} - ${match.away}.`, path: `/partidos/${match.id}` }), robots: noIndex };
  }
  if (item.kind === 'player') return { ...pageMetadata({ title: item.player.name, description: `Estadísticas de ${item.player.name} (${item.player.team.name}) en el Retuerto Sport.`, path: playerUrl(item.player.id), type: 'profile' }), robots: noIndex };
  const { announcement } = item;
  return pageMetadata({ title: announcement.title, description: announcement.excerpt, path: `/anuncios/${announcement.slug}`, type: 'article', publishedTime: announcement.date, image: announcement.image });
}
export async function generateStaticParams() {
  const [data, noticias] = await Promise.all([getClubData(), getNoticias()]);
  return [
    ...data.teams.map(item => ({ section: 'equipos', slug: item.id })),
    ...clubPlayers(data).map(item => ({ section: 'jugadores', slug: item.id })),
    ...noticias.map(item => ({ section: 'anuncios', slug: item.slug })),
    // Fichas de partido ya jugados con acta; el resto se genera al visitarlas.
    ...data.matches.filter(item => lineupFor(item, data.lineups)).map(item => ({ section: 'partidos', slug: item.id })),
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
  const rate = Math.min(100, Math.max(0, Math.round(extra.startRate * 100)));
  const recent = rows.filter(row => row.match?.date).slice(0, 12).reverse();
  const maxMinutes = Math.max(1, ...recent.map(row => Math.max(row.appearance.minutes, matchMinutes(row.team ?? player.team))));
  return <>
    <PlayerBack teams={[player.team, ...player.teams.filter(team => team.id !== player.team.id)].map(({ id, name }) => ({ id, name }))} matchIds={rows.flatMap(row => row.match ? [row.match.id] : [])} />
    <div className={profile.profile}>
      <section className={profile.hero} aria-label="Resumen de la temporada">
        <header className={profile.identity}>
          <div className={profile.dorsal} aria-label={player.number === undefined ? 'Dorsal no disponible' : `Dorsal ${player.number}`}>{player.number ?? '–'}</div>
          <div className={profile.identityText}>
            <h1>{player.name}</h1>
            <p>{player.teams.map((team, index) => <span key={team.id}>{index > 0 && ' · '}<Link href={`/equipos/${team.id}`}>{team.name}</Link></span>)} · Temporada {data.seasons[0]?.name}</p>
          </div>
          <Link className={profile.compare} href={`/estadisticas?vista=comparar&j=${encodeURIComponent(player.id)}`}><GitCompareArrows size={16} aria-hidden /> Comparar</Link>
        </header>
        <dl className={profile.primary}>
          <div><dt>Partidos</dt><dd><PlayerStatDetail rows={rows} metric="played" total={total.played}>{total.played}<small>{total.starts} titular · {total.subIn} suplente</small></PlayerStatDetail></dd></div>
          <div><dt>Minutos</dt><dd><PlayerStatDetail rows={rows} metric="minutes" total={total.minutes}>{total.minutes.toLocaleString('es-ES')}<small>{extra.minutesPerMatch} por partido</small></PlayerStatDetail></dd></div>
          <div><dt>Goles</dt><dd><PlayerStatDetail rows={rows} metric="goals" total={total.goals}>{total.goals}<small>{total.penaltyGoals ? `${total.penaltyGoals} de penalti` : goalMatches ? `en ${goalMatches} partidos` : 'Sin goles registrados'}</small></PlayerStatDetail></dd></div>
        </dl>
      </section>
      <div className={profile.panels}>
        <section className={profile.panel}>
          <h2>Participación</h2>
          <div className={profile.participationTop}><strong>{total.called ? `${rate} %` : '–'}</strong><span>De titular en las convocatorias</span></div>
          <div className={profile.track} aria-hidden="true"><i style={{ width: `${rate}%` }} /></div>
          <dl className={profile.roles}>
            <div><dt>Convocatorias</dt><dd><PlayerStatDetail rows={rows} metric="called" total={total.called}>{total.called}</PlayerStatDetail></dd></div>
            <div><dt>Titularidades</dt><dd><PlayerStatDetail rows={rows} metric="starts" total={total.starts}>{total.starts}</PlayerStatDetail></dd></div>
            <div><dt>Desde el banquillo</dt><dd>{total.subIn}</dd></div>
          </dl>
        </section>
        <section className={profile.panel}>
          <h2>Rendimiento y disciplina</h2>
          <dl className={profile.details}>
            <div><dt>Cada cuánto marca</dt><dd>{extra.minutesPerGoal !== null ? `${extra.minutesPerGoal}′` : '–'}<small>{extra.minutesPerGoal !== null ? 'Minutos por gol' : 'Sin goles'}</small></dd></div>
            <div><dt>Goles cada 90′</dt><dd>{extra.goalsPer90.toLocaleString('es-ES', { maximumFractionDigits: 2 })}</dd></div>
            <div><dt>Amarillas</dt><dd><PlayerStatDetail rows={rows} metric="yellow" total={total.yellow}><i className={profile.yellow} aria-hidden />{total.yellow}</PlayerStatDetail></dd></div>
            <div><dt>Rojas</dt><dd><PlayerStatDetail rows={rows} metric="red" total={total.red}><i className={profile.red} aria-hidden />{total.red}</PlayerStatDetail></dd></div>
          </dl>
        </section>
        {recent.length > 0 && <figure className={`${profile.panel} ${profile.history}`}>
          <figcaption><h2>Minutos por partido</h2><p>Últimas {recent.length} actas con fecha · minutos aproximados · escala de 0 a {maxMinutes} min</p></figcaption>
          <div className={profile.barScroll} tabIndex={0} role="region" aria-label="Minutos aproximados en partidos registrados">
            <ol className={profile.bars}>{recent.map(({ appearance, match, team }) => <li key={`${team?.id}-${appearance.matchId}`}>
              <strong>{match ? <Link href={matchUrl(match)} aria-label={`Ver partido de la jornada ${match.round}: ${appearance.minutes} minutos`}>{appearance.minutes}</Link> : appearance.minutes}<span className="sr-only"> minutos</span></strong>
              <span className={profile.barTrack} aria-hidden="true"><i className={profile.barFill} data-zero={appearance.minutes === 0 || undefined} style={{ height: `${appearance.minutes / maxMinutes * 100}%` }} /></span>
              <small>{match?.date ? dateLabel(match.date, { day: 'numeric', month: 'short' }) : '–'}</small>
            </li>)}</ol>
          </div>
        </figure>}
      </div>
    </div>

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
            <th scope="row">{match ? <Link className="log-rival" href={matchUrl(match)}><Crest name={rival} size={24} />{match.clubSide === 'home' ? 'vs ' : 'en '}{rival}</Link> : <span className="log-rival">{rival}</span>}</th>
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
  if (item.kind === 'match') return <MatchDetail data={item.data} match={item.match} team={item.team} />;
  if (item.kind === 'announcement') {
    const { announcement, noticias, data } = item;
    return <NewsArticle item={announcement} others={noticias.filter(other => other.slug !== announcement.slug)} teams={data.teams} />;
  }
  if (item.kind === 'player') return <PlayerDetail data={item.data} player={item.player} />;

  const { data, team } = item;
  const competition = data.competitions.find(row => row.id === team.competitionId);
  const matches = data.matches.filter(match => match.teamId === team.id);
  const finished = matches.filter(isFinished).sort((a, b) => byDate(b, a));
  // Por jugar (con fecha futura) y, al final, los que aún no tienen fecha. Nunca partidos ya pasados.
  const pending = matches.filter(match => isUpcoming(match) || undated(match)).sort(byDate);
  const [next, following] = pending.filter(match => isNext(match));
  // Ya pasados sin marcador: pendientes de que la federación publique el resultado, o aplazados.
  const noResult = matches.filter(match => !isFinished(match) && !pending.includes(match)).sort((a, b) => byDate(b, a));
  const stats = teamStats(matches);
  const table = data.tables.find(row => row.competitionId === team.competitionId);
  const row = table?.rows.find(entry => entry.teamId === team.id);
  const players = data.players.filter(player => player.teamId === team.id)
    .sort((a, b) => (b.starts + b.subIn) - (a.starts + a.subIn) || b.minutes - a.minutes);
  const scorerData = teamScorers(team, data.scorers, players);
  const scorers = scorerData.rows;
  const leagueResults = (data.results ?? []).filter(result => result.competitionId === team.competitionId);
  const leagueFixtures = leagueSchedule(leagueResults, data.matches, team.competitionId);
  const caption = [competition?.name, competition?.groupName].filter(Boolean).join(' · ');
  const fvfLink = team.fvf && competition?.fvf
    ? `https://www.fvf-bff.eus/pnfg/NPcd/NFG_VisCompeticiones_Grupo?cod_primaria=1000123&codequipo=${team.fvf.teamCode}&codgrupo=${competition.fvf.groupCode}`
    : null;
  const best = stats.biggestWin ? goalsOf(stats.biggestWin) : null;
  const line = timeline(matches);
  const medals = badges(matches, stats);
  const teamGoals = goalBuckets(players.flatMap(player => player.appearances), matchMinutes(team));
  const hasGoalMinutes = teamGoals.some(bucket => bucket.goals > 0);

  const recent = finished.slice(0, 5).reverse();
  const categoryName = data.categories.find(category => category.id === team.categoryId)?.name;
  const season = data.seasons[0]?.name;
  const zones = standingZones(team.competitionId, data.seasons[0]?.id);
  const positionZone = row ? zoneFor(row.position, zones) : undefined;
  // Rival del próximo partido: su puesto, su racha y el partido de ida, si ya se jugó.
  const norm = (name: string) => name.toLowerCase().replace(/["'.]/g, '').replace(/\s+/g, ' ').trim();
  const rivalOf = (match?: typeof next) => match ? (match.clubSide === 'home' ? match.away : match.home) : '';
  const nextCard = (match?: typeof next) => <NextMatchCard match={match} teamName={team.name}
    rival={match && table?.rows.find(entry => norm(entry.club) === norm(rivalOf(match)))}
    firstLeg={match && finished.find(played => norm(rivalOf(played)) === norm(rivalOf(match)))} />;
  const leader = table?.rows[0];
  const above = row ? table?.rows.find(entry => entry.position === row.position - 1) : undefined;

  const temporada = <div className={hub.duo}>
    <section className={hub.card} id="clasificacion" aria-labelledby="t-clasificacion">
      <div className={hub.panelHead}><div><h2 id="t-clasificacion" className={hub.cardTitle}>Clasificación</h2>{caption && <p className={hub.cardSub}>{caption}</p>}</div></div>
      <MiniStandings rows={table?.rows ?? []} zones={zones} showUnverified={['senior', 'juvenil', 'cadete'].includes(team.categoryId)} />
    </section>
    <section className={hub.card} id="partidos" aria-labelledby="t-partidos">
      <div className={hub.panelHead}><div><h2 id="t-partidos" className={hub.cardTitle}>Partidos</h2></div><a className={hub.panelButton} href={`/calendario/${team.id}.ics`} download={`${team.id}.ics`}><CalendarPlus size={15} aria-hidden /> Al calendario</a></div>
      <TeamTabs queryKey="partidos" initial={pending.length ? 'proximos' : 'resultados'} tabs={[
        { id: 'proximos', label: 'Próximos', content: <MatchRows matches={pending} empty="No hay partidos publicados por jugar. La federación suele publicar los horarios a mitad de semana." /> },
        { id: 'resultados', label: 'Resultados', content: <MatchRows matches={finished} empty="Todavía no hay resultados." /> },
        ...(leagueFixtures.length ? [{ id: 'jornadas', label: 'Jornadas', content: <div className={hub.rounds}><LeagueRounds results={leagueFixtures} matchLinks={leagueMatchLinks(leagueFixtures, data.matches)} expectedMatches={table?.rows.length ? Math.floor(table.rows.length / 2) : undefined} caption={caption || 'Liga'} /></div> }] : []),
        ...(noResult.length ? [{ id: 'sin-resultado', label: 'Sin resultado', content: <MatchRows matches={noResult} empty="" /> }] : []),
      ]} />
    </section>
  </div>;

  const evo = evolution(matches, leagueResults, table?.rows ?? []);
  const run = currentRun(line);
  const rec = records(line, stats);
  const homeSide = sideSummary(line, 'home'), awaySide = sideSummary(line, 'away');
  const possible = stats.played * 3;
  const recordItems: RecordItem[] = [
    ...(stats.biggestWin && best ? [{ icon: 'trophy' as const, label: 'Mayor victoria', value: `${best.own}-${best.rival}`, detail: stats.biggestWin.clubSide === 'home' ? `vs ${stats.biggestWin.away}` : `en ${stats.biggestWin.home}` }] : []),
    ...(rec.worst ? [{ icon: 'down' as const, label: 'Peor derrota', value: `${rec.worst.own}-${rec.worst.rival}`, detail: `${rec.worst.match.clubSide === 'home' ? 'vs' : 'en'} ${rec.worst.rivalName}` }] : []),
    ...(rec.wildest ? [{ icon: 'swords' as const, label: 'Partido con más goles', value: `${rec.wildest.own + rec.wildest.rival}`, detail: `${rec.wildest.own}-${rec.wildest.rival} ${rec.wildest.match.clubSide === 'home' ? 'vs' : 'en'} ${rec.wildest.rivalName}` }] : []),
    { icon: 'flame' as const, label: 'Mejor racha', value: `${rec.longestWin}`, detail: `victorias seguidas · ${rec.longestUnbeaten} sin perder` },
    { icon: 'shield' as const, label: 'Porterías a cero', value: `${rec.cleanSheets}`, detail: `en ${stats.played} partidos` },
    { icon: 'goal' as const, label: 'Marcó en', value: `${rec.scoredIn}`, detail: `de ${stats.played} partidos` },
  ];

  // Sin minutos de gol (equipos sin actas), los récords ocupan el sitio de «Cuándo marca».
  const recordsCard = <section className={`${hub.card} ${ts.listCard}`}>
    <div className={hub.panelHead}><h2 className={hub.cardTitle}>Récords de la temporada</h2></div>
    <Records items={recordItems} />
  </section>;
  const estadisticas = stats.played === 0 ? <p className={hub.panelEmpty}>Las estadísticas aparecen en cuanto el equipo juegue su primer partido.</p> : <div className={`${hub.statsGrid} ${ts.dashboard}`} data-league={Boolean(row)} data-minutes={hasGoalMinutes}>
    {row && <section className={`${hub.card} ${hub.full} ${ts.featureCard}`}>
      <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Evolución en liga</h2><p className={hub.cardSub}>{evo.kind === 'position' ? 'Puesto jornada a jornada' : 'Puntos jornada a jornada'}</p></div></div>
      <EvolutionChart teamId={team.id} data={evo} zones={zones} position={row.position} pointsCurrent={stats.points} availableRounds={[...new Set(leagueFixtures.map(f => f.round))]} />
    </section>}
    <section className={hub.card}>
      <div className={hub.panelHead}><h2 className={hub.cardTitle}>Casa y fuera</h2></div>
      <HomeAway line={line} home={homeSide} away={awaySide} showPoints={Boolean(row)} />
    </section>
    <div className={ts.stack}>
      {row && <section className={hub.card}>
        <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Evolución de puntos</h2><p className={hub.cardSub}>Rendimiento por bloques de cinco jornadas</p></div></div>
        <PointsBlocks blocks={pointsBlocks(line)} />
      </section>}
      <section className={hub.card}>
        <div className={hub.panelHead}><h2 className={hub.cardTitle}>El equipo en números</h2></div>
        {run && <div className={ts.runBand}><p className={`${ts.headline} ${run.tone === 'bad' ? ts.bad : ''}`}><b>{run.value}</b><span>{run.text}</span></p><p className={ts.headlineSub}>Racha actual</p></div>}
        <div className={ts.gauges}>
          <Gauge value={stats.won / stats.played} label="Victorias" detail={`${stats.won} de ${stats.played} partidos`} />
          {row && <Gauge value={stats.points / possible} label="Rendimiento" detail={`${stats.points} de ${possible} puntos`} tone="dark" />}
          <Gauge value={rec.scoredIn / stats.played} label="Marca gol" detail={`${average(stats.goalsFor, stats.played)} goles por partido`} tone="green" />
        </div>
      </section>
    </div>
    <section className={hub.card}>
      <div className={hub.panelHead}><h2 className={hub.cardTitle}>Evolución goleadora</h2></div>
      <GoalEvolutionChart line={line} />
    </section>
    <div className={ts.stack}>
      {hasGoalMinutes && <section className={hub.card}>
        <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Cuándo marca</h2><p className={hub.cardSub}>Goles a favor por tramo del partido</p></div></div>
        <GoalBars buckets={teamGoals} />
      </section>}
      {!hasGoalMinutes && recordsCard}
      {medals.length > 0 && <section className={hub.card}>
        <div className={hub.panelHead}><h2 className={hub.cardTitle}>Logros</h2></div>
        <BadgeList items={medals} empty="" />
      </section>}
    </div>
    {hasGoalMinutes && recordsCard}
    <section className={`${hub.card} ${ts.listCard}`}>
      <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Goleadores del equipo</h2>{caption && <p className={hub.cardSub}>{caption}</p>}</div></div>
      <ScorerList scorers={scorers} limit={8} highlight={false} empty={stats.goalsFor > 0 ? 'Tenemos los resultados, pero todavía no disponemos de los goleadores identificados en esta competición.' : 'Todavía no hay goleadores registrados.'} />
      {scorerData.source === 'sheets' && <p className={ts.chartNote}>Según las actas disponibles.{scorers.reduce((sum, scorer) => sum + scorer.goals, 0) > stats.goalsFor ? ' Hay diferencias con los marcadores oficiales pendientes de revisión.' : ''}</p>}
    </section>
    <section className={`${hub.card} ${hub.full}`}>
      <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Todos los resultados</h2><p className={hub.cardSub}>Partido a partido, con el escudo del rival</p></div></div>
      <ResultStrip line={line} />
    </section>
  </div>;

  const plantilla = team.playerStats ? <div className={hub.statsStack}>
    <section className={hub.card} id="plantilla">
      <div className={hub.panelHead}><div><h2 className={hub.cardTitle}>Plantilla</h2><p className={hub.cardSub}>{players.length} jugadores · {players.filter(player => player.minutes > 0).length} con minutos esta temporada</p></div>
        {players.length > 1 && <Link className={hub.panelButton} href={`/estadisticas?vista=comparar&j=${players.slice(0, 2).map(player => player.playerId).join(',')}`}>Comparar</Link>}</div>
      <LeaderCards items={teamLeaders(players)} />
      <Squad players={players} photos={playerPhotos(players.map(player => player.playerId))} />
      <p className="note">Datos de las actas de la federación. Los minutos son aproximados. El acta no indica el puesto: es orientativo, según el dorsal y los goles, salvo que el club lo haya fijado.</p>
    </section>
  </div> : null;

  return <>
    <header key={`intro-${team.id}`} className={hub.intro}>
      <div className={hub.introText}>
        <h1>{team.name}</h1>
        <p>{categoryName && <span className={hub.introTag}>{categoryName}</span>}{caption || 'Competición por confirmar'}{season && <span className={hub.introSeason}>Temporada {season}</span>}</p>
      </div>
      <div className={hub.introActions}><Link className={hub.introAvisos} href={`/ajustes?equipo=${team.id}#avisos`}><Bell size={16} aria-hidden />Avisos</Link><Favorite team={team} /></div>
    </header>
    <TeamSwitcher groups={teamGroups(data)} current={team.id} />

    <section key={`summary-${team.id}`} className={hub.dash} aria-label="Resumen del equipo">
      {next ? <UntilKickoff match={next} after={nextCard(following)}>{nextCard(next)}</UntilKickoff> : nextCard()}
      <FormCard positionZone={positionZone ? zoneLabels[positionZone] : undefined} position={row?.position} points={row?.points ?? (stats.played ? stats.points : undefined)} goalsFor={stats.goalsFor} goalsAgainst={stats.goalsAgainst} last={recent}
        gaps={[
          ...(row && leader && row.position > 1 ? [`A ${leader.points - row.points} pts del líder`] : row?.position === 1 ? ['Líder del grupo'] : []),
          ...(row && above ? [`A ${above.points - row.points} del ${above.position}º`] : []),
          ...(stats.played ? [`${percent(stats.won, stats.played)} de victorias`] : []),
        ]} />
    </section>

    <TeamTabs variant="pill" queryKey="vista" anchor="equipo-pestanas" tabs={[
      { id: 'temporada', label: 'Temporada', content: temporada },
      ...(plantilla ? [{ id: 'plantilla', label: 'Plantilla', content: plantilla }] : []),
      { id: 'estadisticas', label: 'Estadísticas', content: estadisticas },
    ]} />

    {fvfLink && <p className={hub.source}><a className="external" href={fvfLink}>Ficha del equipo en la Federación Vizcaína de Fútbol <ArrowUpRight size={14} /></a></p>}
  </>;
}
