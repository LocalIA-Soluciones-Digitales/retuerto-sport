import Link from 'next/link';
import { Flame, Goal, Shield, Swords, TrendingDown, Trophy } from 'lucide-react';
import type { TimelinePoint } from '../lib/insights';
import type { Scorer } from '../lib/models';
import { formLabel, formShort } from '../lib/stats';
import type { Evolution, SideSummary } from '../lib/team-stats';
import { Crest } from './players';
import { matchUrl } from '../lib/match-detail';
import styles from './team-stats.module.css';

const colors = { W: '#157a43', D: '#9a7a1c', L: '#b4102f' } as const;

/** Evolución jornada a jornada: puesto en la tabla (si hay jornadas completas) o puntos acumulados frente al ritmo del líder. */
export function EvolutionChart({ data }: { data: Evolution }) {
  const { points, kind, max, leaderPace } = data;
  if (points.length < 2) return <p className={styles.empty}>La gráfica aparece en cuanto haya al menos dos jornadas jugadas.</p>;
  const W = 760, H = 250, left = 40, right = 18, top = 26, bottom = 32;
  const n = points.length;
  const x = (i: number) => left + (n === 1 ? 0 : (i * (W - left - right)) / (n - 1));
  const lastRound = points.at(-1)!.round;
  const yMax = kind === 'position' ? max : Math.max(max, leaderPace ? Math.ceil(leaderPace * lastRound) : 0);
  const y = (value: number) => kind === 'position'
    ? top + ((value - 1) * (H - top - bottom)) / Math.max(1, yMax - 1)
    : H - bottom - (value * (H - top - bottom)) / Math.max(1, yMax);
  const path = points.map((point, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(point.value).toFixed(1)}`).join(' ');
  const area = `${path} L${x(n - 1).toFixed(1)},${H - bottom} L${x(0).toFixed(1)},${H - bottom} Z`;
  const ticks = kind === 'position'
    ? [1, Math.ceil(yMax / 2), yMax]
    : [0, Math.round(yMax / 2), yMax];
  const pace = kind === 'points' && leaderPace
    ? `M${x(0).toFixed(1)},${y(leaderPace * points[0]!.round).toFixed(1)} L${x(n - 1).toFixed(1)},${y(leaderPace * lastRound).toFixed(1)}` : null;
  const best = kind === 'position' ? Math.min(...points.map(point => point.value)) : null;
  return <figure className={styles.evolution} data-animate-chart>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={kind === 'position'
      ? `Puesto jornada a jornada: ${points.map(point => `jornada ${point.round}, ${point.label}`).join('; ')}`
      : `Puntos acumulados: ${points.map(point => `jornada ${point.round}, ${point.value}`).join('; ')}`}>
      <defs>
        <linearGradient id="evo-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--club)" stopOpacity=".22" />
          <stop offset="100%" stopColor="var(--club)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map(tick => <g key={tick}>
        <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} className={styles.grid} />
        <text x={left - 8} y={y(tick) + 4} className={styles.axis} textAnchor="end">{kind === 'position' ? `${tick}º` : tick}</text>
      </g>)}
      {kind === 'points' && <path d={area} fill="url(#evo-fill)" className={styles.area} />}
      {pace && <><path d={pace} className={styles.pace} /><text x={W - right} y={y(leaderPace! * lastRound) - 8} textAnchor="end" className={styles.paceLabel}>Ritmo del líder</text></>}
      <path d={path} pathLength={1} className={styles.line} />
      {points.map((point, i) => <g key={point.round}>
        <circle cx={x(i)} cy={y(point.value)} r={i === n - 1 ? 6 : 4.5} className={styles.dot}
          style={point.result ? { stroke: colors[point.result] } : undefined} data-best={point.value === best || undefined} />
        {(n <= 20 || i % 2 === 0 || i === n - 1) && <text x={x(i)} y={y(point.value) - 11} textAnchor="middle" className={i === n - 1 ? styles.labelLast : styles.label}>{point.label}</text>}
        <text x={x(i)} y={H - 10} textAnchor="middle" className={styles.axis}>J{point.round}</text>
      </g>)}
    </svg>
  </figure>;
}

/** Contador circular (porcentaje) con la cifra en el centro. */
export function Gauge({ value, label, detail, tone = 'club' }: { value: number; label: string; detail: string; tone?: 'club' | 'green' | 'dark' }) {
  const r = 34, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, value));
  return <div className={styles.gauge} data-animate-chart>
    <svg viewBox="0 0 84 84" aria-hidden>
      <circle cx="42" cy="42" r={r} className={styles.gaugeTrack} />
      <circle cx="42" cy="42" r={r} className={`${styles.gaugeValue} ${styles[tone]}`} strokeDasharray={`${(pct * c).toFixed(1)} ${c.toFixed(1)}`} style={{ "--arc-length": (pct * c).toFixed(1), "--arc-circle": c.toFixed(1) } as React.CSSProperties} transform="rotate(-90 42 42)" />
      <text x="42" y="47" textAnchor="middle" className={styles.gaugeText}>{Math.round(pct * 100)}%</text>
    </svg>
    <p><strong>{label}</strong><span>{detail}</span></p>
  </div>;
}

/** Casa y fuera, cara a cara: V-E-D en cajas de color, goles y puntos. */
export function HomeAway({ home, away }: { home: SideSummary; away: SideSummary }) {
  const row = (label: string, side: SideSummary) => <div className={styles.side}>
    <span className={styles.sideLabel}>{label}<small>{side.played} PJ</small></span>
    <span className={styles.wdl} aria-label={`${side.won} victorias, ${side.drawn} empates, ${side.lost} derrotas`}>
      <i className={styles.W}>{side.won}</i><i className={styles.D}>{side.drawn}</i><i className={styles.L}>{side.lost}</i>
    </span>
    <span className={styles.sideGoals}>{side.goalsFor}-{side.goalsAgainst}</span>
    <span className={styles.sidePts}>{side.points}<small>pts</small></span>
  </div>;
  return <div className={styles.homeAway}>{row('En casa', home)}{row('Fuera', away)}</div>;
}

/** Goles del equipo por tramos de 15 minutos (según el minuto del acta). */
export function GoalBars({ buckets }: { buckets: { label: string; goals: number }[] }) {
  const max = Math.max(1, ...buckets.map(bucket => bucket.goals));
  const top = buckets.reduce((a, b) => (b.goals > a.goals ? b : a), buckets[0]!);
  return <div className={styles.goalBars} data-animate-chart>
    {buckets.map(bucket => <div key={bucket.label} className={styles.goalRow} data-top={bucket === top && bucket.goals > 0 || undefined}>
      <span>{bucket.label}</span>
      <span className={styles.goalTrack}><i style={{ width: `${(bucket.goals / max) * 100}%` }} /></span>
      <b>{bucket.goals}</b>
    </div>)}
  </div>;
}

/** Tira de resultados: cada partido con el escudo del rival, el marcador y la jornada. */
export function ResultStrip({ line }: { line: TimelinePoint[] }) {
  return <ol className={styles.strip}>{line.map(point => <li key={point.match.id} style={{ '--res': colors[point.result] } as React.CSSProperties}
    title={`J${point.match.round} · ${formLabel[point.result]} ${point.own}-${point.rival} ${point.match.clubSide === 'home' ? 'contra' : 'en'} ${point.rivalName}`}>
    <span className={styles.stripRound}>J{point.match.round}</span>
    <Crest name={point.rivalName} size={26} />
    <Link href={matchUrl(point.match)} className={styles.stripLink}><b>{point.match.score!.home}-{point.match.score!.away}</b></Link>
    <span className={styles.stripMeta}>{point.match.clubSide === 'home' ? 'Casa' : 'Fuera'} · {formShort[point.result]}</span>
  </li>)}</ol>;
}

export interface RecordItem { icon: 'trophy' | 'down' | 'swords' | 'flame' | 'shield' | 'goal'; label: string; value: string; detail?: string }
const icons = { trophy: Trophy, down: TrendingDown, swords: Swords, flame: Flame, shield: Shield, goal: Goal };

export function Records({ items }: { items: RecordItem[] }) {
  return <ul className={styles.records}>{items.map(item => {
    const Icon = icons[item.icon];
    return <li key={item.label}>
      <span className={`${styles.recordIcon} ${styles[`i-${item.icon}`]}`}><Icon size={18} aria-hidden /></span>
      <span className={styles.recordText}><small>{item.label}</small>{item.detail && <span>{item.detail}</span>}</span>
      <b>{item.value}</b>
    </li>;
  })}</ul>;
}

/** Goleadores del grupo: podio marcado y los del club resaltados (aunque estén más abajo). */
export function ScorerList({ scorers, limit = 5, highlight = true }: { scorers: Scorer[]; limit?: number; highlight?: boolean }) {
  if (!scorers.length) return <p className={styles.empty}>La federación no publica goleadores para esta competición.</p>;
  const ranked = scorers.map((scorer, index) => ({ scorer, rank: index + 1 }));
  const shown = ranked.filter(item => item.rank <= limit || (highlight && item.scorer.teamId));
  return <ol className={styles.scorers}>{shown.map((item, i) => {
    const gap = i > 0 && item.rank - shown[i - 1]!.rank > 1;
    return <li key={`${item.rank}-${item.scorer.name}`} className={highlight && item.scorer.teamId ? styles.ours : undefined} data-podium={item.rank <= 3 ? item.rank : undefined}>
      {gap && <span className={styles.gap} aria-hidden>···</span>}
      <span className={styles.rank}>{item.rank}</span>
      <Crest name={item.scorer.club} club={Boolean(item.scorer.teamId)} size={26} />
      <span className={styles.scorerName}><strong>{item.scorer.name}</strong><small>{item.scorer.club} · {item.scorer.played} partidos{item.scorer.penalties ? ` · ${item.scorer.penalties} de penalti` : ''}</small></span>
      <b>{item.scorer.goals}</b>
    </li>;
  })}</ol>;
}
