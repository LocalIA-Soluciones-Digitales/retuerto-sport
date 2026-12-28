import { average, percent, type TeamStats } from '../lib/stats';
import styles from './club-overview.module.css';

const number = (value: number) => value.toLocaleString('es-ES');

export function ClubOverview({ stats, teams }: { stats: TeamStats; teams: number }) {
  const results = [
    { label: 'Victorias', value: stats.won, color: styles.win },
    { label: 'Empates', value: stats.drawn, color: styles.draw },
    { label: 'Derrotas', value: stats.lost, color: styles.loss },
  ];
  const margin = stats.goalsFor - stats.goalsAgainst;
  const goalTotal = stats.goalsFor + stats.goalsAgainst;
  return <div className={styles.overview}>
    <section className={styles.results} aria-label="Balance de partidos">
      <div className={styles.headline}>
        <strong>{number(stats.played)}</strong>
        <div><h3>Partidos disputados</h3><p>{teams} {teams === 1 ? 'equipo' : 'equipos'}</p></div>
      </div>
      {stats.played > 0
        ? <div className={styles.resultTrack} aria-hidden="true">{results.filter(item => item.value > 0).map(item =>
          <span key={item.label} className={item.color} style={{ flexGrow: item.value }} />)}</div>
        : <p className={styles.empty}>Todavía no hay resultados registrados.</p>}
      <dl className={styles.resultsLegend}>{results.map(item => <div key={item.label}>
        <dt><i className={item.color} aria-hidden />{item.label}</dt>
        <dd>{number(item.value)} <small>{percent(item.value, stats.played)}</small></dd>
      </div>)}</dl>
    </section>
    <section className={styles.goals} aria-label="Balance goleador">
      <h3>Balance de goles</h3>
      <dl className={styles.goalPair}>
        <div><dt>A favor</dt><dd>{number(stats.goalsFor)}<small>{average(stats.goalsFor, stats.played)} por partido</small></dd></div>
        <div><dt>En contra</dt><dd>{number(stats.goalsAgainst)}<small>{average(stats.goalsAgainst, stats.played)} por partido</small></dd></div>
      </dl>
      {goalTotal > 0 && <div className={styles.goalTrack} aria-hidden="true">
        <span className={styles.for} style={{ flexGrow: stats.goalsFor }} />
        <span className={styles.against} style={{ flexGrow: stats.goalsAgainst }} />
      </div>}
      <dl className={styles.goalFooter}>
        <div><dt>Diferencia</dt><dd>{margin > 0 ? '+' : ''}{number(margin)}</dd></div>
        <div><dt>Porterías a cero</dt><dd>{number(stats.cleanSheets)} <small>{percent(stats.cleanSheets, stats.played)}</small></dd></div>
      </dl>
    </section>
  </div>;
}
