import { Crest } from './players';
import styles from './match-detail.module.css';
import { dateLabel } from '../lib/dates';
import { formLabel, formShort } from '../lib/stats';
import type { FormResult, Match, Standing, Table } from '../lib/models';
import { previewStandings } from '../lib/match-preview';

function RecentForm({ row, name }: { row?: Standing; name: string }) {
  const form = row?.form?.slice(-5) ?? [];
  return <div className={styles.previewForm} aria-label={`Racha de ${name}`}>
    {form.length ? form.map((result: FormResult, index) =>
      <span className={styles.previewResult} data-result={result} key={index} aria-label={formLabel[result]} title={formLabel[result]}>{formShort[result]}</span>
    ) : <span className={styles.previewMissing}>Sin resultados</span>}
  </div>;
}

export function MatchPreview({ match, tables }: { match: Match; tables: Table[] }) {
  const { home, away, updatedAt } = previewStandings(match, tables);
  const both = Boolean(home && away);
  const side = (name: string, isHome: boolean) => <div className={styles.previewTeam}>
    <Crest name={name} club={match.clubSide === (isHome ? 'home' : 'away')} size={32} />
    <strong>{name}</strong>
  </div>;
  const val = (n: number | undefined, suffix = '') => n === undefined ? '—' : `${n}${suffix}`;
  const record = (row?: Standing) => row ? `${row.won}-${row.drawn}-${row.lost}` : '—';
  const date = updatedAt && Number.isFinite(Date.parse(updatedAt)) ? dateLabel(updatedAt, { day: 'numeric', month: 'short' }) : undefined;
  const metrics = [
    { label: 'Posición', home: val(home?.position, 'º'), away: val(away?.position, 'º') },
    { label: 'Puntos', home: val(home?.points), away: val(away?.points) },
    { label: 'Partidos jugados', home: val(home?.played), away: val(away?.played) },
    { label: 'V-E-D', home: record(home), away: record(away) },
  ];
  const goals = [
    { label: 'Goles a favor', home: home?.for, away: away?.for },
    { label: 'Goles en contra', home: home?.against, away: away?.against },
  ];
  return <section className={`${styles.block} ${styles.previewCard}`} aria-label="Previa del partido">
    <div className={styles.blockHead}><h2>Previa del partido</h2>{date && <span>Datos a {date}</span>}</div>
    <div className={styles.previewTeams}>{side(match.home, true)}{side(match.away, false)}</div>
    {home || away ? <>
      <dl className={styles.previewMetrics}>
        {metrics.map((metric, i) => <div key={metric.label} className={styles.previewMetric} data-primary={i < 2 ? 'true' : undefined}>
          <dt>{metric.label}</dt><dd>{metric.home}</dd><dd>{metric.away}</dd>
        </div>)}
      </dl>
      <div className={styles.previewFormBlock}>
        <h3>Últimos 5 partidos</h3>
        <div className={styles.previewForms}><RecentForm row={home} name={match.home} /><RecentForm row={away} name={match.away} /></div>
        <small>V Victoria · E Empate · D Derrota</small>
      </div>
      <ul className={styles.previewGoals} data-club-side={match.clubSide} data-animate-chart>
        {goals.map(goal => {
          const max = Math.max(goal.home ?? 0, goal.away ?? 0, 1);
          return <li key={goal.label}>
            <div className={styles.previewGoalHead}><b>{val(goal.home)}</b><span>{goal.label}</span><b>{val(goal.away)}</b></div>
            {both && <div className={styles.previewBars} aria-hidden>
              <span><i style={{ width: `${(goal.home ?? 0) / max * 100}%` }} /></span>
              <span><i style={{ width: `${(goal.away ?? 0) / max * 100}%` }} /></span>
            </div>}
          </li>;
        })}
      </ul>
      {!both && <p className={styles.previewFoot}>La federación todavía no dispone de la clasificación de uno de los equipos.</p>}
      <p className={styles.previewFoot}>Clasificación de la última sincronización disponible.</p>
    </> : <p className={styles.empty}>La comparativa estará disponible cuando se publique la clasificación de los equipos.</p>}
  </section>;
}
