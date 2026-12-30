import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, FileText, Info } from 'lucide-react';
import { Benches, Compare, Legend, MatchHero, Pitch, Timeline, type BenchSub } from '../../../../components/match-detail';
import styles from '../../../../components/match-detail.module.css';
import { MatchRows } from '../../../../components/team-hub';
import { MatchPreview } from '../../../../components/match-preview';
import { categories as categoryInfo } from '../../../../lib/fvf/teams';
import { lineupFor, matchUrl, sideNumbers, sidesOf, timelineOf } from '../../../../lib/match-detail';
import type { ClubData, Match, MatchLineup, Team } from '../../../../lib/models';
import { byDate, isUpcoming } from '../../../../lib/schedule';
import { MatchStrip } from '../../../../components/match-strip';
import { formShort, resultFor } from '../../../../lib/stats';
import { playerUrl, clubPlayers } from '../../../../lib/players';
import { MatchBack } from '../../../../components/detail-back';
import { playerFromMatch } from '../../../../lib/navigation-links';
import { Crest } from '../../../../components/players';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/** Cambios de cada equipo, para el banquillo. */
function benchSubs(lineup: MatchLineup, profileIds: ReadonlySet<string>) {
  const byId = new Map(lineup.players.map(player => [player.playerId, player]));
  const club: BenchSub[] = lineup.subs.map(sub => ({ minute: sub.minute, inKey: sub.inId, outLabel: byId.get(sub.outId)?.short, outHref: profileIds.has(sub.outId) ? playerUrl(sub.outId) : undefined }));
  const rival: BenchSub[] = (lineup.rival?.subs ?? []).map(sub => ({ minute: sub.minute, inKey: `r${sub.inNumber}`, outLabel: sub.outNumber !== undefined ? `el ${sub.outNumber}` : undefined }));
  return { club, rival };
}

/** Ficha de un partido en una sola pantalla: marcador, alineaciones, cronología, cifras y banquillos. */
export function MatchDetail({ data, match, team }: { data: ClubData; match: Match; team: Team }) {
  const lineup = lineupFor(match, data.lineups);
  const competition = data.competitions.find(row => row.id === match.competitionId);
  const minutes = categoryInfo.find(item => item.id === team.categoryId)?.matchMinutes ?? 90;
  const teamMatches = data.matches.filter(row => row.teamId === team.id).sort(byDate);
  const index = teamMatches.findIndex(row => row.id === match.id);
  const prev = index > 0 ? teamMatches[index - 1] : undefined;
  const next = index >= 0 && index < teamMatches.length - 1 ? teamMatches[index + 1] : undefined;
  const rival = rivalOf(match);
  const meetings = teamMatches.filter(row => row.id !== match.id && rivalOf(row) === rival);
  const profileIds = new Set(clubPlayers(data).map(player => player.id));
  const events = lineup ? timelineOf(match, lineup, profileIds).map(event => ({ ...event, href: playerFromMatch(event.href, match.id), outHref: playerFromMatch(event.outHref, match.id) })) : [];
  const hasRound = (data.results ?? []).some(row => row.competitionId === match.competitionId && row.round === match.round);

  const headToHead = meetings.length > 0 && <section className={styles.block}>
    <div className={styles.blockHead}><h2>Contra {rival}</h2><span>Esta temporada</span></div>
    <MatchRows matches={meetings} empty="" />
  </section>;

  // Contexto del equipo: posición, puntos, últimos resultados y siguiente partido.
  const standing = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(row => row.teamId === team.id);
  const played = teamMatches.filter(row => resultFor(row));
  const upTo = played.filter(row => byDate(row, match) <= 0).slice(-5);
  const upcoming = teamMatches.find(row => !row.score && byDate(row, match) > 0);
  const context = <section className={`${styles.block} ${styles.contextBlock}`}>
    <div className={styles.blockHead}><h2>Así va {team.name}</h2>{competition && <span>{competition.name}</span>}</div>
    {standing && <div className={styles.contextNums}>
      <div><b>{standing.position}º</b><small>Posición</small></div>
      <div><b>{standing.points}</b><small>Puntos</small></div>
      <div><b>{standing.won}-{standing.drawn}-{standing.lost}</b><small>G-E-P</small></div>
      <div><b>{standing.for}:{standing.against}</b><small>Goles</small></div>
    </div>}
    {upTo.length > 0 && <>
      <p className={styles.contextLabel}>Últimos resultados</p>
      <ol className={styles.formRow}>{upTo.map(row => {
        const result = resultFor(row)!;
        return <li key={row.id}><Link href={matchUrl(row)} className={`${styles.formTile} ${styles[`f${result}`]} ${row.id === match.id ? styles.formCurrent : ''}`} title={`J${row.round} · ${row.home} ${row.score!.home}-${row.score!.away} ${row.away}`}>
          <Crest name={rivalOf(row)} size={22} />
          <b>{row.score!.home}-{row.score!.away}</b>
          <span>{formShort[result]}</span>
        </Link></li>;
      })}</ol>
    </>}
    {upcoming && <Link href={matchUrl(upcoming)} className={styles.nextMatch}>
      <small>Próximo partido · J{upcoming.round}</small>
      <span><Crest name={rivalOf(upcoming)} size={22} /> {upcoming.clubSide === 'home' ? 'vs' : 'en'} {rivalOf(upcoming)}</span>
      <ArrowRight size={15} aria-hidden />
    </Link>}
  </section>;

  let body: React.ReactNode;
  if (lineup) {
    const { home, away } = sidesOf(match, lineup, profileIds);
    for (const side of [home, away]) for (const man of side.men) man.href = playerFromMatch(man.href, match.id);
    const subs = benchSubs(lineup, profileIds);
    for (const sub of subs.club) sub.outHref = playerFromMatch(sub.outHref, match.id);
    const homeSubs = home.club ? subs.club : subs.rival;
    const awaySubs = away.club ? subs.club : subs.rival;
    const h = sideNumbers(home, match.score?.home, homeSubs.length);
    const a = sideNumbers(away, match.score?.away, awaySubs.length);
    const hasRival = Boolean(lineup.rival);
    const stats = <section className={styles.block}>
      <div className={styles.blockHead}><h2>Estadísticas</h2></div>
      <div className={styles.compareTeams}><span>{home.name}</span><span>{away.name}</span></div>
      <Compare rows={[
        { label: 'Goles', home: h.goals, away: a.goals },
        { label: 'Tarjetas amarillas', home: h.yellow, away: a.yellow, hide: !hasRival && !h.yellow && !a.yellow },
        { label: 'Tarjetas rojas', home: h.red, away: a.red },
        { label: 'Cambios', home: h.subs, away: a.subs, hide: !hasRival },
        { label: 'Jugadores utilizados', home: h.used, away: a.used, hide: !hasRival },
        { label: 'Convocados', home: h.called, away: a.called, hide: !hasRival },
      ]} />
    </section>;
    body = <>
      <div className={styles.top}>
        <div className={styles.colMain}>
          <section className={`${styles.block} ${styles.pitchBlock}`}>
            <div className={styles.blockHead}><h2>Alineaciones</h2><Legend /></div>
            <Pitch home={home} away={away} />
          </section>
          <section className={`${styles.block} ${styles.timelineBlock}`}>
            <div className={styles.blockHead}><h2>Minuto a minuto</h2><span>{home.name} · {away.name}</span></div>
            <Timeline match={match} events={events} halfAt={minutes / 2} />
          </section>
        </div>
        <div className={styles.colSide}>
          <div className={styles.statsBlock}>{stats}</div>
          <section className={`${styles.block} ${styles.benchBlock}`}>
            <div className={styles.blockHead}><h2>Banquillos</h2></div>
            <Benches home={home} away={away} homeSubs={homeSubs} awaySubs={awaySubs} />
          </section>
          {headToHead && <div className={styles.h2hBlock}>{headToHead}</div>}
          <div className={styles.h2hBlock}>{context}</div>
        </div>
      </div>
      <p className={styles.note}><Info size={13} aria-hidden /><span>Datos del acta oficial de la federación. El acta no recoge asistencias ni posiciones; del rival se muestran solo los dorsales{hasRival ? '' : ' y se completarán en la próxima sincronización'}.</span></p>
    </>;
  } else if (!match.score && (isUpcoming(match) || match.status === 'postponed' || (!match.date && match.status === 'scheduled'))) {
    const previousMeetings = meetings.filter(row => row.score && (match.date ? byDate(row, match) < 0 : true));
    body = <div className={`${styles.grid} ${styles.previewGrid}`}>
      <MatchPreview match={match} tables={data.tables} />
      <div className={styles.stack}>
        {previousMeetings.length > 0 && <section className={styles.block}>
          <div className={styles.blockHead}><h2>Últimos enfrentamientos</h2><span>Esta temporada</span></div>
          <MatchRows matches={previousMeetings} empty="" />
        </section>}
        <section className={`${styles.block} ${styles.previewActa}`}>
          <FileText size={22} aria-hidden /><div><h2>Acta del partido</h2><p>Las alineaciones, goles, tarjetas y cambios estarán disponibles después del encuentro, cuando se publique y sincronice el acta.</p></div>
        </section>
      </div>
    </div>;
  } else {
    body = <div className={styles.grid}>
      <section className={`${styles.block} ${styles.pending}`}>
        <h2>{match.score ? 'Acta pendiente' : 'Previa'}</h2>
        <p>{match.score
          ? 'Las alineaciones, los goles, las tarjetas y los cambios aparecerán en cuanto la federación publique el acta.'
          : 'Cuando se juegue el partido y la federación publique el acta verás aquí las alineaciones, los cambios, las tarjetas y los goles minuto a minuto.'}</p>
      </section>
      <div className={styles.stack}>{headToHead}{context}</div>
    </div>;
  }

  return <>
    <MatchBack teamId={team.id} teamName={team.name} round={match.round} hasRound={hasRound} />
    <MatchStrip matches={teamMatches} currentId={match.id} upcomingId={teamMatches.find(row => isUpcoming(row))?.id} />
    <MatchHero match={match} teamName={team.name} teamId={team.id} competition={competition?.name} events={events} />
    <div className={styles.page}>{body}</div>
    <nav className={styles.pager} aria-label="Otros partidos del equipo">
      <div className={styles.pagerNav}>
        {prev ? <Link href={matchUrl(prev)} className={styles.pagerPrev}><ArrowLeft size={16} aria-hidden /><span><small>Anterior · J{prev.round}</small><b>{rivalOf(prev)}</b></span></Link> : <span className={styles.pagerEmpty}>Primer partido</span>}
        {next ? <Link href={matchUrl(next)} className={styles.pagerNext}><span><small>Siguiente · J{next.round}</small><b>{rivalOf(next)}</b></span><ArrowRight size={16} aria-hidden /></Link> : <span className={styles.pagerEmpty}>Último partido</span>}
      </div>
      {match.externalId && <a className={styles.acta} href={`https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpPartido?cod_primaria=1000120&CodActa=${match.externalId}&cod_acta=${match.externalId}`} target="_blank" rel="noopener noreferrer">
        <i aria-hidden><FileText size={17} /></i>
        <span><b>Acta oficial del partido</b><small>Federación Vizcaína de Fútbol · fvf-bff.eus</small></span>
        <ArrowUpRight size={16} aria-hidden />
      </a>}
    </nav>
  </>;
}
