import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, Info } from 'lucide-react';
import { Bench, Legend, MatchFacts, MatchHero, Pitch, Timeline } from '../../../../components/match-detail';
import styles from '../../../../components/match-detail.module.css';
import { MatchRows } from '../../../../components/team-hub';
import { TeamTabs } from '../../../../components/team-tabs';
import { categories as categoryInfo } from '../../../../lib/fvf/teams';
import { lineupFor, matchUrl, timelineOf } from '../../../../lib/match-detail';
import type { ClubData, Match, Team } from '../../../../lib/models';
import { byDate } from '../../../../lib/schedule';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/** Ficha de un partido: marcador, alineación sobre el campo, banquillo, cronología y cifras. */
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
  const events = lineup ? timelineOf(lineup) : [];

  const headToHead = meetings.length > 0 && <section className={`${styles.block} ${styles.block}`}>
    <div className={styles.blockHead}><h2>Contra {rival}</h2><span>Esta temporada</span></div>
    <MatchRows matches={meetings} empty="" />
  </section>;

  const note = <p className={styles.note}><Info size={13} aria-hidden /> <span>Datos del acta oficial de la federación: goles, tarjetas y cambios del Retuerto. El acta no recoge asistencias ni posiciones, y del rival solo se publica el marcador.</span></p>;

  return <>
    <Link className="back" href={`/equipos/${team.id}`}><ArrowLeft size={17} /> {team.name}</Link>
    <MatchHero match={match} teamName={team.name} teamId={team.id} competition={competition?.name} lineup={lineup} />
    <div style={{ marginTop: 18 }}>
      {lineup
        ? <TeamTabs variant="pill" tabs={[
          {
            id: 'alineacion', label: 'Alineación', content: <div className={styles.grid}>
              <section className={styles.block}>
                <div className={styles.blockHead}><h2>{lineup.players.filter(player => player.starter).length === 11 ? 'Once inicial' : 'Titulares'}</h2><span>{team.name}</span></div>
                <Pitch lineup={lineup} />
                <Legend />
              </section>
              <div className={styles.stack}>
                <section className={styles.block}>
                  <div className={styles.blockHead}><h2>Banquillo</h2><span>{lineup.subs.length} cambio{lineup.subs.length === 1 ? '' : 's'}</span></div>
                  <Bench lineup={lineup} />
                </section>
                <section className={styles.block}>
                  <div className={styles.blockHead}><h2>El partido en cifras</h2></div>
                  <MatchFacts match={match} lineup={lineup} />
                </section>
              </div>
            </div>,
          },
          {
            id: 'cronologia', label: 'Cronología', count: events.length || undefined, content: <section className={`${styles.block} ${styles.block}`}>
              <div className={styles.blockHead}><h2>Minuto a minuto</h2><span>{match.clubSide === 'home' ? 'Retuerto, a la izquierda' : 'Retuerto, a la derecha'}</span></div>
              <Timeline match={match} events={events} halfAt={minutes / 2} />
              <Legend />
            </section>,
          },
          {
            id: 'datos', label: 'Datos', content: <div className={styles.grid}>
              <section className={styles.block}>
                <div className={styles.blockHead}><h2>El partido en cifras</h2></div>
                <MatchFacts match={match} lineup={lineup} />
              </section>
              {headToHead || <section className={styles.block}><div className={styles.blockHead}><h2>Contra {rival}</h2></div><p className={styles.empty}>Es el único partido contra este rival por ahora.</p></section>}
            </div>,
          },
        ]} />
        : <div className={styles.grid}>
          <section className={`${styles.block} ${styles.pending}`}>
            <div className={styles.blockHead} style={{ justifyContent: 'center' }}><h2>{match.score ? 'Acta pendiente' : 'Previa'}</h2></div>
            <p>{match.score
              ? 'La alineación, los goleadores, las tarjetas y los cambios aparecerán en cuanto la federación publique el acta.'
              : 'Cuando se juegue el partido y la federación publique el acta verás aquí la alineación, los cambios, las tarjetas y los goles minuto a minuto.'}</p>
          </section>
          {headToHead}
        </div>}
    </div>
    {lineup && note}
    <nav className={styles.pager} aria-label="Otros partidos del equipo">
      {prev ? <Link href={matchUrl(prev)}><ArrowLeft size={15} aria-hidden /> J{prev.round} · {rivalOf(prev)}</Link> : <span />}
      {next ? <Link href={matchUrl(next)}>J{next.round} · {rivalOf(next)} <ArrowRight size={15} aria-hidden /></Link> : <span />}
    </nav>
    {match.externalId && <p className={styles.note}><a href={`https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpPartido?cod_primaria=1000120&CodActa=${match.externalId}&cod_acta=${match.externalId}`} target="_blank" rel="noopener noreferrer">Ver el acta en la federación <ArrowUpRight size={13} aria-hidden /></a></p>}
  </>;
}
