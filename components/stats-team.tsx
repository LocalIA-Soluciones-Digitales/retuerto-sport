'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { RankKey, StatMatch, StatTeam, Tally } from '../lib/club-stats';
import { playerUrl } from '../lib/players';
import { formLabel, formShort } from '../lib/stats';
import { currentRun } from '../lib/team-stats';
import { Crest } from './players';
import { chance } from './stats-forecast';
import { count, dayMonth, num, share, vars } from './stats-format';
import { matchTip, ResultLegend, ResultSplit } from './stats-parts';
import dash from './stats-dashboard.module.css';
import styles from './stats-team.module.css';

/* Apartados que solo salen con un equipo elegido. */

/** La temporada del equipo, partido a partido: barra según la diferencia de goles y debajo el marcador y el rival. */
function MatchRun({ matches }: { matches: StatMatch[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  // En pantallas estrechas se empieza por lo último jugado.
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth; }, []);
  const max = Math.min(6, Math.max(1, ...matches.map(match => Math.abs(match.own - match.against))));
  return <figure className={styles.run}>
    <figcaption>Su temporada, partido a partido. Hacia arriba, victorias; hacia abajo, derrotas; cuanto más larga, más goles de diferencia. El primer número es siempre el del Retuerto.</figcaption>
    <div ref={scroller} className={styles.runScroll} tabIndex={0} role="region" aria-label="Partidos de la temporada, en orden"><ol style={vars({ '--n': matches.length })}>{matches.map(match => <li key={match.id}>
      <Link href={match.href} prefetch={false} data-tip={matchTip(match)} aria-label={`Jornada ${match.round}, ${dayMonth(match.date)}: ${formLabel[match.result]} ${match.own}-${match.against} ${match.home ? 'en casa contra' : 'fuera contra'} ${match.rival}`}>
        <span className={styles.runBar}><i data-r={match.result} style={vars({ '--v': Math.min(1, Math.abs(match.own - match.against) / max) })} /></span>
        <b data-r={match.result}>{match.own}-{match.against}</b>
        <Crest name={match.rival} size={28} />
        <span className={styles.runRival}>{match.rival}</span>
        <small>{match.home ? 'Casa' : 'Fuera'}, {dayMonth(match.date)}</small>
      </Link>
    </li>)}</ol></div>
  </figure>;
}

export function TeamSummary({ team, total, matches }: { team: StatTeam; total: Tally; matches: StatMatch[] }) {
  const { league } = team, run = currentRun(matches);
  const gap = league && (league.position === 1 ? league.gap ? `${count(league.gap, 'punto', 'puntos')} más que el segundo` : 'Empatado a puntos con el segundo'
    : league.gap ? `A ${count(league.gap, 'punto', 'puntos')} del líder` : 'Empatado a puntos con el líder');
  return <div className={dash.hero} style={vars({ '--cat': team.color })}>
    <header className={styles.title}><div><h2>{team.name}</h2>{league && <p>{league.name}</p>}</div>
      <Link href={`/equipos/${team.id}`}>Ver equipo <ArrowRight size={16} aria-hidden /></Link></header>
    <div className={dash.heroMain}>
      <p className={dash.heroFigure}><strong>{share(total.W, total.played)}<small>%</small></strong><span>de los partidos,<br />ganados</span></p>
      <ResultSplit total={total} large />
      <ResultLegend />
    </div>
    <dl className={`${dash.kpis} ${styles.kpis}`}>
      {league && <div><dt>Puesto</dt><dd>{league.position}º<small> de {league.size}</small></dd><dd>{gap}</dd></div>}
      <div><dt>Puntos</dt><dd>{num(league?.points ?? total.points)}</dd><dd>{num(total.points / total.played, 1)} por partido</dd></div>
      {run && <div><dt>Racha</dt><dd>{num(run.value)}</dd><dd>{run.text}</dd></div>}
      <div><dt>Goles marcados</dt><dd>{num(total.goalsFor)}</dd><dd>{num(total.goalsFor / total.played, 1)} por partido</dd></div>
      <div><dt>Goles encajados</dt><dd>{num(total.goalsAgainst)}</dd><dd>{num(total.goalsAgainst / total.played, 1)} por partido</dd></div>
      <div><dt>Partidos sin encajar</dt><dd>{num(total.cleanSheets)}</dd><dd>{share(total.cleanSheets, total.played)} % de los jugados</dd></div>
    </dl>
    <MatchRun matches={matches} />
  </div>;
}

const ASPECT: Record<RankKey, { label: string; unit: string; show?: (value: number) => string }> = {
  recent: { label: 'Últimos cinco partidos', unit: 'puntos por partido' },
  home: { label: 'En casa', unit: 'puntos por partido' },
  away: { label: 'Fuera', unit: 'puntos por partido' },
  for: { label: 'Goles que marca', unit: 'por partido' },
  against: { label: 'Goles que encaja', unit: 'por partido' },
  clean: { label: 'Partidos sin encajar', unit: 'de los jugados', show: value => `${Math.round(value * 100)} %` },
};

/** Puesto del equipo en su grupo en cada aspecto: una casilla por equipo, con la suya marcada. */
export function GroupRanks({ team }: { team: StatTeam }) {
  return <div className={`${dash.panel} ${styles.ranks}`}>
    <ul>{team.ranks.map(({ key, value, position, size, mean, tied }) => {
      const { label, unit, show = item => num(item, 1) } = ASPECT[key];
      // Empatado con medio grupo no se está entre los mejores, aunque el puesto compartido sea alto.
      const third = position + tied <= Math.ceil(size / 3) ? 'W' : position > size * 2 / 3 ? 'L' : 'D';
      return <li key={key}>
        <p><b>{label}</b><small>{show(value)} {unit}; la media del grupo, {show(mean)}{tied > 0 && `. Empatado con ${tied === 1 ? 'otro' : `otros ${tied}`}`}</small></p>
        <span className={styles.cells} aria-hidden>{Array.from({ length: size }, (_, index) => <i key={index} data-r={index + 1 === position ? third : undefined} />)}</span>
        <strong>{position}º<small> de {size}</small></strong>
      </li>;
    })}</ul>
    <p className={dash.legend}><span><i data-r="W" />Entre los mejores</span><span><i data-r="D" />Zona media</span><span><i data-r="L" />Entre los peores</span></p>
  </div>;
}

/** Quién marca y cuánto depende el equipo de sus goleadores. */
export function Scorers({ team, goals }: { team: StatTeam; goals: number }) {
  const shown = team.scorers.slice(0, 7), max = shown[0].goals;
  const signed = team.scorers.reduce((sum, item) => sum + item.goals, 0);
  const three = team.scorers.slice(0, 3).reduce((sum, item) => sum + item.goals, 0);
  return <div className={`${dash.panel} ${styles.scorers}`}>
    <h3>Quién marca</h3>
    <p className={dash.hint}>{count(team.scorers.length, 'jugador ha marcado', 'jugadores distintos han marcado')} esta temporada.{team.scorers.length > 3 && ` Los tres primeros suman el ${share(three, signed)} % de los goles.`}</p>
    <ol>{shown.map(item => <li key={item.id}><Link href={playerUrl(item.id)}>
      <span>{item.name}</span><small>{count(item.played, 'partido', 'partidos')}</small>
      <span className={styles.goals} aria-hidden><i style={vars({ '--v': item.goals / max })} /></span><b>{item.goals}<span className="sr-only"> goles</span></b>
    </Link></li>)}</ol>
    {signed < goals && <p className={dash.small}>Las actas identifican al goleador en {num(signed)} de los {num(goals)} goles.</p>}
  </div>;
}

/** Todos los rivales del grupo: cómo son, qué pasó y qué opciones hay en lo que queda. */
export function Rivals({ team, matches }: { team: StatTeam; matches: StatMatch[] }) {
  const pending = team.rivals.some(rival => rival.left.length);
  return <div className={`${dash.panel} ${dash.tablePanel} ${styles.rivals}`} tabIndex={0} role="region" aria-label="Rivales del grupo"><table>
    <caption className="sr-only">Rivales de {team.name}</caption>
    <thead><tr><th scope="col">Rival</th><th scope="col">Puntos</th><th scope="col">Marca</th><th scope="col">Encaja</th><th scope="col">Últimos 5</th><th scope="col">Contra el Retuerto</th>{pending && <th scope="col">Opciones de ganar</th>}</tr></thead>
    <tbody>{team.rivals.map(rival => <tr key={rival.club}>
      <th scope="row"><span className={styles.rival}><b>{rival.position}º</b><Crest name={rival.club} size={26} /><span>{rival.club}</span></span></th>
      <td>{rival.points}</td><td>{num(rival.scored, 1)}</td><td>{num(rival.conceded, 1)}</td>
      <td><span className={dash.form}>{rival.form.map((result, index) => <i key={index} data-r={result} aria-label={formLabel[result]}>{formShort[result]}</i>)}</span></td>
      <td><span className={styles.results}>{matches.filter(match => match.rival === rival.club).map(match =>
        <Link key={match.id} href={match.href} prefetch={false} className={dash.cell} data-r={match.result} data-tip={matchTip(match)}>{match.own}-{match.against}</Link>)}
        {!matches.some(match => match.rival === rival.club) && <small>Sin jugar</small>}</span></td>
      {pending && <td><span className={styles.odds}>{rival.left.length ? rival.left.filter((item, index) => index === 0 || item.home !== undefined).map((item, index) => <span key={index} data-tip={`Ganar ${chance(item.W)}\nEmpatar ${chance(item.D)}\nPerder ${chance(item.L)}`}>
        <small>{item.home === undefined ? count(rival.left.length, 'partido', 'partidos') : item.home ? 'En casa' : 'Fuera'}</small><span aria-hidden><i style={vars({ '--v': item.W })} /></span><b>{chance(item.W)}</b></span>) : <small>Ya no se cruzan</small>}</span></td>}
    </tr>)}</tbody>
  </table></div>;
}
