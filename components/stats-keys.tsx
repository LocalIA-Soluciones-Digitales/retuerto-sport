import { Hourglass, House, Undo2 } from 'lucide-react';
import { byLevel, firstGoal, goalPhases, halfTime, margins, PHASES, tally, type StatMatch, type StatTeam, type Tally } from '../lib/club-stats';
import type { FormResult } from '../lib/models';
import { ResultLegend, ResultSplit } from './stats-parts';
import { count, num, share } from './stats-format';
import styles from './stats-dashboard.module.css';

export function HomeAway({ matches }: { matches: StatMatch[] }) {
  const sides = [{ label: 'En casa', total: tally(matches.filter(match => match.home)) }, { label: 'Fuera', total: tally(matches.filter(match => !match.home)) }];
  return <div className={styles.panel}>
    <h3>En casa y fuera</h3>
    <p className={styles.hint}>Porcentaje de partidos ganados en cada campo.</p>
    <div className={styles.sides}>{sides.map(({ label, total }) => <div key={label}>
      <p className={styles.sideHead}><span>{label}</span><strong>{total.played ? `${share(total.W, total.played)} %` : '–'}</strong></p>
      {total.played > 0 && <><ResultSplit total={total} />
        <p className={styles.small}>{num(total.goalsFor / total.played, 1)} goles marcados y {num(total.goalsAgainst / total.played, 1)} encajados por partido</p></>}
    </div>)}</div>
    {sides.every(({ total }) => total.played > 0) && <p className={styles.callout}><House size={18} aria-hidden /><span><b>{num(sides[0].total.points / sides[0].total.played, 1)} puntos por partido en casa</b> y {num(sides[1].total.points / sides[1].total.played, 1)} fuera.</span></p>}
    <ResultLegend />
  </div>;
}

export function Phases({ matches, teams }: { matches: StatMatch[]; teams: StatTeam[] }) {
  const detailed = matches.filter(match => match.goals);
  const phases = goalPhases(detailed, teams);
  const max = Math.max(1, ...phases.flatMap(phase => [phase.own, phase.against]));
  const bar = (value: number, key: FormResult) => <span className={styles.phaseBar}><b>{value}</b><i data-r={key} style={{ height: `${(value / max) * 100}%` }} /></span>;
  return <div className={styles.panel}>
    <h3>Cuándo llegan los goles</h3>
    <p className={styles.hint}>Cada parte, dividida en tres tramos iguales.</p>
      <div className={styles.halves}>{[0, 3].map(start => <div key={start}>
        <div className={styles.phases}>{phases.slice(start, start + 3).map((phase, index) => <div key={index} data-tip={`${start ? '2ª' : '1ª'} parte, ${PHASES[start + index].toLowerCase()}\n${count(phase.own, 'gol marcado', 'goles marcados')}\n${count(phase.against, 'gol encajado', 'goles encajados')}`}>
          <div className={styles.phasePair}>{bar(phase.own, 'W')}{bar(phase.against, 'L')}</div>
          <small>{PHASES[start + index]}</small>
        </div>)}</div>
        <p>{start ? '2ª parte' : '1ª parte'}</p>
      </div>)}</div>
      <p className={styles.legend}><span><i data-r="W" />Marcados</span><span><i data-r="L" />Encajados</span></p>
      <p className={styles.small}>Con {count(detailed.length, 'partido', 'partidos')} cuya acta recoge el minuto de todos los goles.</p>
  </div>;
}

export function FirstGoal({ matches }: { matches: StatMatch[] }) {
  const { scored, conceded, comebacks } = firstGoal(matches);
  return <div className={styles.panel}>
    <h3>El primer gol</h3>
    <p className={styles.hint}>Cuánto ganamos según quién marca antes.</p>
      <div className={styles.sides}>{[{ label: 'Si marcamos primero', total: scored }, { label: 'Si marca primero el rival', total: conceded }].map(({ label, total }) => <div key={label}>
        <p className={styles.sideHead}><span>{label}</span><strong>{total.played ? `${share(total.W, total.played)} %` : '–'}</strong></p>
        {total.played > 0 && <><ResultSplit total={total} /><p className={styles.small}>{count(total.played, 'partido', 'partidos')}</p></>}
      </div>)}</div>
      <p className={styles.callout}><Undo2 size={18} aria-hidden /><span><b>{count(comebacks.length, 'remontada', 'remontadas')}</b>: partidos ganados después de empezar perdiendo.</span></p>
  </div>;
}

/** Lista de situaciones con su porcentaje de victorias y el reparto de resultados. */
function Sides({ items }: { items: { label: string; total: Tally }[] }) {
  return <div className={styles.sides}>{items.map(({ label, total }) => <div key={label}>
    <p className={styles.sideHead}><span>{label}</span><strong>{total.played ? `${share(total.W, total.played)} %` : '–'}</strong></p>
    {total.played > 0 ? <><ResultSplit total={total} /><p className={styles.small}>{count(total.played, 'partido', 'partidos')}</p></> : <p className={styles.small}>Todavía ningún partido</p>}
  </div>)}</div>;
}

export function HalfTime({ matches, teams }: { matches: StatMatch[]; teams: StatTeam[] }) {
  const { ahead, level, behind, late } = halfTime(matches, teams);
  const from = teams.length === 1 ? `desde el minuto ${Math.round(teams[0].minutes * 5 / 6)}` : 'en los 15 minutos finales de un partido de 90, o su equivalente';
  return <div className={styles.panel}>
    <h3>Según el descanso</h3>
    <p className={styles.hint}>Cuánto ganamos según cómo se llega al descanso.</p>
    <Sides items={[{ label: 'Ganando', total: ahead }, { label: 'Empatando', total: level }, { label: 'Perdiendo', total: behind }]} />
    <p className={styles.callout}><Hourglass size={18} aria-hidden /><span><b>{count(late.won, 'punto ganado', 'puntos ganados')} y {num(late.lost)} {late.lost === 1 ? 'perdido' : 'perdidos'} al final</b>: {from}.</span></p>
  </div>;
}

export function Levels({ matches, teams }: { matches: StatMatch[]; teams: StatTeam[] }) {
  const [top, middle, bottom] = byLevel(matches, teams);
  return <div className={styles.panel}>
    <h3>Según el rival</h3>
    <p className={styles.hint}>Cuánto ganamos según el puesto que ocupa hoy el rival en la tabla.</p>
    <Sides items={[{ label: 'Contra los de arriba', total: top }, { label: 'Contra los de la mitad', total: middle }, { label: 'Contra los de abajo', total: bottom }]} />
    <ResultLegend />
  </div>;
}

export function Margins({ matches }: { matches: StatMatch[] }) {
  const list = margins(matches), max = Math.max(1, ...list.map(item => item.count));
  const close = list.filter(item => Math.abs(item.size) <= 1).reduce((sum, item) => sum + item.count, 0);
  const label = (size: number) => size === 0 ? 'Empate' : `${size > 0 ? '+' : '−'}${Math.abs(size)}${Math.abs(size) === 3 ? ' o más' : ''}`;
  const key = (size: number): FormResult => size > 0 ? 'W' : size < 0 ? 'L' : 'D';
  return <div className={styles.panel}>
    <h3>Por cuántos goles</h3>
    <p className={styles.hint}>Partidos según la diferencia de goles al final.</p>
    <div className={styles.margins}>{list.map(item => <div key={item.size} data-tip={`${item.size === 0 ? 'Empates' : `${item.size > 0 ? 'Ganados' : 'Perdidos'} por ${Math.abs(item.size)}${Math.abs(item.size) === 3 ? ' o más' : ''}`}\n${count(item.count, 'partido', 'partidos')}`}>
      <span className={styles.phaseBar}><b>{item.count}</b><i data-r={key(item.size)} style={{ height: `${(item.count / max) * 100}%` }} /></span>
      <small>{label(item.size)}</small>
    </div>)}</div>
    <p className={styles.small}>{share(close, matches.length)} % de los partidos se deciden por un gol o acaban en empate.</p>
    <ResultLegend />
  </div>;
}
