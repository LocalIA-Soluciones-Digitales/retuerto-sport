import type { StatMatch, StatTeam, Tally } from '../lib/club-stats';
import type { FormResult } from '../lib/models';
import { formLabel } from '../lib/stats';
import { count, dayMonth, share } from './stats-format';
import styles from './stats-dashboard.module.css';

/* Piezas que comparten los apartados del panel de estadísticas. */

export const RESULTS: FormResult[] = ['W', 'D', 'L'];
export const plural: Record<FormResult, string> = { W: 'Victorias', D: 'Empates', L: 'Derrotas' };
export const matchTip = (match: StatMatch) => `${match.own}-${match.against} · ${formLabel[match.result]}\n${match.home ? 'En casa contra' : 'Fuera contra'} ${match.rival}\n${dayMonth(match.date)}`;

export interface Row { team: StatTeam; matches: StatMatch[]; total: Tally }

/** Reparto de victorias, empates y derrotas con el número dentro de cada tramo. */
export function ResultSplit({ total, large = false }: { total: Tally; large?: boolean }) {
  return <div className={large ? `${styles.split} ${styles.splitLarge}` : styles.split} role="img"
    aria-label={RESULTS.map(key => `${plural[key]}: ${total[key]}`).join(', ')}>
    {RESULTS.filter(key => total[key] > 0).map(key => <span key={key} data-r={key} style={{ flexGrow: total[key] }}
      data-tip={`${plural[key]}: ${total[key]}\n${share(total[key], total.played)} % de ${count(total.played, 'partido', 'partidos')}`}>
      {share(total[key], total.played) >= 8 && total[key]}
    </span>)}
  </div>;
}

export function ResultLegend() {
  return <p className={styles.legend}>{RESULTS.map(key => <span key={key}><i data-r={key} />{plural[key]}</span>)}</p>;
}
