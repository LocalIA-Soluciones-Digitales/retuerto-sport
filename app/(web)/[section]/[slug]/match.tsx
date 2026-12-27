import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, Info } from 'lucide-react';
import { Benches, Compare, Legend, MatchHero, Pitch, Timeline, type BenchSub } from '../../../../components/match-detail';
import styles from '../../../../components/match-detail.module.css';
import { MatchRows } from '../../../../components/team-hub';
import { categories as categoryInfo } from '../../../../lib/fvf/teams';
import { lineupFor, matchUrl, sideNumbers, sidesOf, timelineOf } from '../../../../lib/match-detail';
import type { ClubData, Match, MatchLineup, Team } from '../../../../lib/models';
import { byDate } from '../../../../lib/schedule';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/** Cambios de cada equipo, para el banquillo. */
function benchSubs(lineup: MatchLineup) {
  const byId = new Map(lineup.players.map(player => [player.playerId, player]));
  const club: BenchSub[] = lineup.subs.map(sub => ({ minute: sub.minute, inKey: sub.inId, outLabel: byId.get(sub.outId)?.short }));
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
  const events = lineup ? timelineOf(match, lineup) : [];

  const headToHead = meetings.length > 0 && <section className={styles.block}>
    <div className={styles.blockHead}><h2>Contra {rival}</h2><span>Esta temporada</span></div>
    <MatchRows matches={meetings} empty="" />
  </section>;

  let body: React.ReactNode;
  if (lineup) {
    const { home, away } = sidesOf(match, lineup);
    const subs = benchSubs(lineup);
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
        <section className={`${styles.block} ${styles.pitchBlock}`}>
          <div className={styles.blockHead}><h2>Alineaciones</h2><Legend /></div>
          <Pitch home={home} away={away} />
        </section>
        {stats}
      </div>
      <div className={styles.grid}>
        <section className={styles.block}>
          <div className={styles.blockHead}><h2>Minuto a minuto</h2><span>{home.name} · {away.name}</span></div>
          <Timeline match={match} events={events} halfAt={minutes / 2} />
        </section>
        <div className={styles.stack}>
          <section className={styles.block}>
            <div className={styles.blockHead}><h2>Banquillos</h2></div>
            <Benches home={home} away={away} homeSubs={homeSubs} awaySubs={awaySubs} />
          </section>
          {headToHead}
        </div>
      </div>
      <p className={styles.note}><Info size={13} aria-hidden /><span>Datos del acta oficial de la federación. El acta no recoge asistencias ni posiciones; del rival se muestran solo los dorsales{hasRival ? '' : ' y se completarán en la próxima sincronización'}.</span></p>
    </>;
  } else {
    body = <div className={styles.grid}>
      <section className={`${styles.block} ${styles.pending}`}>
        <h2>{match.score ? 'Acta pendiente' : 'Previa'}</h2>
        <p>{match.score
          ? 'Las alineaciones, los goles, las tarjetas y los cambios aparecerán en cuanto la federación publique el acta.'
          : 'Cuando se juegue el partido y la federación publique el acta verás aquí las alineaciones, los cambios, las tarjetas y los goles minuto a minuto.'}</p>
      </section>
      {headToHead}
    </div>;
  }

  return <>
    <Link className="back" href={`/equipos/${team.id}`}><ArrowLeft size={17} /> {team.name}</Link>
    <MatchHero match={match} teamName={team.name} teamId={team.id} competition={competition?.name} events={events} />
    <div className={styles.page}>{body}</div>
    <nav className={styles.pager} aria-label="Otros partidos del equipo">
      {prev ? <Link href={matchUrl(prev)}><ArrowLeft size={15} aria-hidden /><span><small>Jornada {prev.round}</small>{rivalOf(prev)}</span></Link> : <span />}
      {match.externalId && <a className={styles.acta} href={`https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpPartido?cod_primaria=1000120&CodActa=${match.externalId}&cod_acta=${match.externalId}`} target="_blank" rel="noopener noreferrer">Acta oficial <ArrowUpRight size={13} aria-hidden /></a>}
      {next ? <Link href={matchUrl(next)} className={styles.pagerNext}><span><small>Jornada {next.round}</small>{rivalOf(next)}</span><ArrowRight size={15} aria-hidden /></Link> : <span />}
    </nav>
  </>;
}
