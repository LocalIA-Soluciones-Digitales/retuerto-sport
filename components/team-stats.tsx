'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { StatDetail, StatRows, MatchStatRow } from './stat-detail';
import { roundUrl } from '../lib/navigation-links';
import { navigateWithinPage } from './navigation-query';
import { goalEvolution } from '../lib/chart-details';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Flame, Goal, House, List, MapPin, Shield, Swords, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import type { TimelinePoint } from '../lib/insights';
import { playerUrl, type LinkedScorer } from '../lib/players';
import { formLabel, formShort } from '../lib/stats';
import type { Evolution, PointsBlock, SideSummary } from '../lib/team-stats';
import { zoneFor, zoneLabels, type StandingZones, type StandingZone } from '../lib/standing-zones';
import { Crest } from './players';
import { matchUrl } from '../lib/match-detail';
import styles from './team-stats.module.css';

const colors = { W: '#157a43', D: '#9a7a1c', L: '#b4102f' } as const;

const zoneColors: Record<StandingZone, string> = { promotion: '#157a43', playoff: '#967013', relegation: '#b4102f' };
const shortZones: Record<StandingZone, string> = { promotion: 'Ascenso', playoff: 'Promoción', relegation: 'Descenso' };

/** En escritorio la gráfica tiene alto fijo y ocupa todo el ancho: el lienzo se ensancha sin agrandar letras ni puntos. */
function useChartWidth(base: number, height: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(base);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const desktop = window.matchMedia('(min-width: 1000px)');
    const measure = () => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return; // pestaña oculta
      setWidth(desktop.matches ? Math.max(base, Math.round(height * rect.width / rect.height)) : base);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [base, height]);
  return [ref, width] as const;
}

/** Histórico calculado; la posición actual oficial se muestra por separado. */
export function EvolutionChart({ teamId, data, zones, position, pointsCurrent, availableRounds }: { teamId: string; data: Evolution; zones?: StandingZones; position?: number; pointsCurrent: number; availableRounds: number[] }) {
  const { points, kind, max } = data;
  const [picked, setPicked] = useState<number | null>(null);
  const selectedIndex = Math.max(0, Math.min(points.length - 1, picked ?? points.length - 1));
  const selected = points[selectedIndex];
  const last = points.at(-1), first = last ? points.find(p => p.round >= last.round - 5) : undefined;
  const delta = last && first && last.round !== first.round && kind === 'position' ? first.value - last.value : null;
  const H = 212;
  const [chartRef, W] = useChartWidth(440, H);
  const left = 32, right = 23, top = 23, bottom = 29;
  const n = points.length, minRound = points[0]?.round ?? 1, maxRound = last?.round ?? 1;
  const x = (round: number) => left + (round - minRound) * (W - left - right) / Math.max(1, maxRound - minRound);
  const yMax = Math.max(2, max);
  const y = (v: number) => kind === 'position' ? top + (v - .5) * (H - top - bottom) / yMax : H - bottom - v * (H - top - bottom) / yMax;
  const path = points.map((point, i) => `${i ? 'L' : 'M'}${x(point.round).toFixed(1)},${y(point.value).toFixed(1)}`).join(' ');
  const ticks = [...new Set(kind === 'position' ? [1, Math.ceil(yMax / 2), yMax] : [0, Math.round(yMax / 2), yMax])];
  const stride = Math.max(1, Math.ceil((maxRound - minRound) / 5));
  const activeZones = kind === 'position' && zones ? (['promotion', 'playoff', 'relegation'] as const).filter(z => zones[z].some(p => p <= max)) : [];
  const officialZone = position ? zoneFor(position, zones) : undefined;
  // El globo no se sale por la izquierda: taparía los puestos del eje.
  const labelX = selected ? Math.max(left + 18, x(selected.round)) : 0;
  const choose = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = (e.clientX - rect.left) / rect.width * W;
    setPicked(nearestPoint(points.map(p => x(p.round)), cx));
  };
  return <div className={styles.evolutionBody}>
    <div className={styles.chartHeader}>
      <div className={styles.chartStat}><b>{position ? `${position}º` : pointsCurrent}</b><span>{position ? 'Posición oficial actual' : 'Puntos obtenidos'}</span>
        {officialZone && <small style={{ color: zoneColors[officialZone] }}>{zoneLabels[officialZone]}</small>}
      </div>
      {delta !== null && first && last && <div className={styles.trend} data-tone={delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral'}>
        {delta > 0 ? <TrendingUp size={19} aria-hidden /> : delta < 0 ? <TrendingDown size={19} aria-hidden /> : null}
        <div><strong>{delta === 0 ? 'Sin cambio' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'puesto' : 'puestos'}`}</strong><small>J{first.round} – J{last.round}</small></div>
      </div>}
    </div>
    {n < 2 ? <p className={styles.empty}>La gráfica aparece cuando hay al menos dos jornadas con resultados.</p> : <figure className={styles.evolution} data-animate-chart>
      <svg ref={chartRef} viewBox={`0 0 ${W} ${H}`} className={`${styles.scrubChart} ${styles.wideChart}`} onPointerDown={e => { if(e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId); choose(e); }} onPointerMove={e => { if(e.pointerType === "mouse" || e.currentTarget.hasPointerCapture(e.pointerId)) choose(e); }} role="img" aria-label={`${kind === 'position' ? 'Puestos orientativos' : 'Puntos acumulados'}: ${points.map(p => `Jornada ${p.round}, ${p.label}`).join('; ')}`}>
        {activeZones.flatMap(zone => (zones?.[zone] ?? []).filter(p => p > 0 && p <= max).map(p =>
          <rect key={`${zone}-${p}`} x={left} y={top + (p - 1) * (H - top - bottom) / yMax} width={W - left - right} height={(H - top - bottom) / yMax} fill={zoneColors[zone]} opacity=".13" />))}
        {ticks.map(tick => <g key={tick}><line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} className={styles.grid} /><text x={left - 7} y={y(tick) + 4} className={styles.axis} textAnchor="end">{kind === 'position' ? `${tick}º` : tick}</text></g>)}
        <path d={path} pathLength={1} className={styles.line} />
        {points.map((point, i) => <g key={point.round}><circle cx={x(point.round)} cy={y(point.value)} r={i === selectedIndex ? 5 : 2.8} className={styles.dot}><title>{`J${point.round}: ${point.label}`}</title></circle>
          {(i === 0 || (i !== n - 1 && (point.round - minRound) % stride === 0 && maxRound - point.round >= stride) || i === n - 1) && <text x={x(point.round)} y={H - 10} textAnchor="middle" className={styles.axis}>J{point.round}</text>}
        </g>)}
        {selected && <g><line x1={x(selected.round)} x2={x(selected.round)} y1={top} y2={H-bottom} className={styles.selectedLine}/><rect x={labelX - 16} y={y(selected.value) - 23} width="32" height="17" rx="4" fill="var(--club)" /><text x={labelX} y={y(selected.value) - 11} textAnchor="middle" className={styles.endLabel}>{selected.label}</text></g>}
      </svg>
      {selected && <><RoundPicker count={n} index={selectedIndex} round={selected.round} onChange={setPicked}/><div className={styles.chartSelection}><strong>J{selected.round} · {selected.label}{kind === 'points' ? ' pts' : ''}</strong>{availableRounds.includes(selected.round) ? <Link href={roundUrl(teamId,selected.round)} className={styles.chartLink} onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
        if (navigateWithinPage(event.currentTarget.href)) event.preventDefault();
      }}>Ver jornada <ChevronRight size={16}/></Link> : <span>Jornada no disponible</span>}</div></>}
      {activeZones.length > 0 && <div className={styles.chartLegend}>{activeZones.map(z => <span key={z}><i style={{ background: zoneColors[z] }} />{shortZones[z]}</span>)}</div>}
      <figcaption className={styles.chartNote}>{kind === 'position' ? `Puestos orientativos hasta J${last?.round}, ${data.reconciled ? 'reconstruidos con los resultados que cuentan en la clasificación oficial actual' : 'calculados con jornadas completas'}. Los desempates pueden diferir de la clasificación oficial.` : 'No hay datos suficientes para reconstruir los puestos por jornada. Se muestran los puntos acumulados de los partidos con marcador publicado.'}</figcaption>
    </figure>}
  </div>;
}


function nearestPoint(xs: number[], x: number) {
  return xs.reduce((best,p,i) => Math.abs(p-x)<Math.abs(xs[best]-x)?i:best,0);
}

function RoundPicker({count,index,round,onChange}:{count:number;index:number;round:number;onChange:(i:number)=>void}) {
  return <div className={styles.roundControls}>
    <button type="button" disabled={index===0} aria-label="Jornada anterior" onClick={()=>onChange(index-1)}><ChevronLeft size={18}/></button>
    <label><span className="sr-only">Seleccionar jornada</span><input type="range" min={0} max={count-1} value={index} aria-valuetext={`Jornada ${round}`} onChange={e=>onChange(Number(e.target.value))}/></label>
    <button type="button" disabled={index===count-1} aria-label="Jornada siguiente" onClick={()=>onChange(index+1)}><ChevronRight size={18}/></button>
  </div>;
}

export function GoalEvolutionChart({line}:{line:TimelinePoint[]}) {
  const points=goalEvolution(line);
  const [picked,setPicked]=useState<number|null>(null);
  const index=Math.max(0,Math.min(points.length-1,picked??points.length-1));
  const selected=points[index];
  if(!selected) return <p className={styles.empty}>Todavía no hay resultados.</p>;
  const W=440,H=200,left=32,right=23,top=20,bottom=29;
  const maximum=Math.max(1,...points.map(p=>Math.max(p.own,p.rival)));
  const max=Math.ceil(maximum/3)*3;
  const x=(i:number)=>left+i*(W-left-right)/Math.max(1,points.length-1);
  const y=(v:number)=>H-bottom-v*(H-top-bottom)/max;
  const choose=(e:PointerEvent<SVGSVGElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect();
    setPicked(nearestPoint(points.map((_,i)=>x(i)),(e.clientX-rect.left)/rect.width*W));
  };
  return <div className={styles.goalEvolution}>
    <div className={styles.goalTotals}><div><small>A favor</small><b style={{color:'#157a43'}}>{selected.own}</b></div><div><small>En contra</small><b style={{color:'var(--club)'}}>{selected.rival}</b></div></div>
    <figure className={styles.evolution}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.scrubChart} role="img" aria-label="Goles acumulados a favor y en contra por jornada" onPointerDown={e=>{if(e.pointerType!=='mouse')e.currentTarget.setPointerCapture(e.pointerId);choose(e)}} onPointerMove={e=>{if(e.pointerType==='mouse'||e.currentTarget.hasPointerCapture(e.pointerId))choose(e)}}>
        {[0,max/3,2*max/3,max].map(t=><g key={t}><line x1={left} x2={W-right} y1={y(t)} y2={y(t)} className={styles.grid}/><text x={left-7} y={y(t)+4} textAnchor="end" className={styles.axis}>{t}</text></g>)}
        {(['own','rival'] as const).map(metric=><g key={metric} style={{color:metric==='own'?'#157a43':'var(--club)'}}><polyline points={points.map((p,i)=>`${x(i)},${y(p[metric])}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinejoin="round"/>{points.map((p,i)=><circle key={p.round} cx={x(i)} cy={y(p[metric])} r={i===index?5:3} fill="currentColor"/>)}</g>)}
        <line x1={x(index)} x2={x(index)} y1={top} y2={H-bottom} className={styles.selectedLine}/>
        {points.map((p,i)=>(i===0||i===points.length-1||i%Math.max(1,Math.ceil(points.length/5))===0 && i<points.length-2)&&<text key={p.round} x={x(i)} y={H-10} textAnchor="middle" className={styles.axis}>J{p.round}</text>)}
      </svg>
      <RoundPicker count={points.length} index={index} round={selected.round} onChange={setPicked}/>
      <div className={styles.chartSelection}><strong>Jornada {selected.round}</strong><span>Goles acumulados</span></div>
      <StatRows>{selected.matches.map(p=><MatchStatRow key={p.match.id} match={p.match} detail={`${p.match.score!.home}–${p.match.score!.away}`}/>)}</StatRows>
      <figcaption className={styles.chartNote}>Según los marcadores publicados, agrupados por jornada.</figcaption>
    </figure>
  </div>;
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

/** Resumen interactivo: todos los resultados, local o visitante. */
export function HomeAway({ line, home, away, showPoints = true }: { line: TimelinePoint[]; home: SideSummary; away: SideSummary; showPoints?: boolean }) {
  const [sideChoice, setSideChoice] = useState<'all' | 'home' | 'away'>('all');
  const total: SideSummary = {
    played: home.played + away.played,
    points: home.points + away.points,
    won: home.won + away.won,
    drawn: home.drawn + away.drawn,
    lost: home.lost + away.lost,
    goalsFor: home.goalsFor + away.goalsFor,
    goalsAgainst: home.goalsAgainst + away.goalsAgainst,
  };
  const choices = [
    { key: 'all', label: 'Total', summary: total, Icon: List },
    { key: 'home', label: 'Casa', summary: home, Icon: House },
    { key: 'away', label: 'Fuera', summary: away, Icon: MapPin },
  ] as const;
  const selected = sideChoice === 'all' ? total : sideChoice === 'home' ? home : away;
  const selectedLine = sideChoice === 'all' ? line : line.filter(p => p.match.clubSide === sideChoice);
  const scope = sideChoice === 'all' ? 'Todos los partidos' : sideChoice === 'home' ? 'Partidos en casa' : 'Partidos fuera';
  const suffix = sideChoice === 'all' ? ' totales' : sideChoice === 'home' ? ' en casa' : ' fuera';
  const rate = selected.played ? Math.round(selected.won / selected.played * 100) : null;

  return <div className={styles.homeAway}>
    <div className={styles.sideCards} role="group" aria-label="Filtrar estadísticas por local o visitante">
      {choices.map(({ key, label, summary, Icon }) => <button key={key} type="button" className={styles.sideCard} aria-pressed={sideChoice === key} onClick={() => setSideChoice(key)}>
        <span><Icon size={16} aria-hidden />{label}</span>
        <b>{showPoints ? summary.points : summary.played}{showPoints && <small> pts</small>}</b>
        <small>{showPoints ? `${summary.played} ${summary.played === 1 ? 'partido' : 'partidos'}` : summary.played === 1 ? 'partido' : 'partidos'}</small>
      </button>)}
    </div>
    <p className={styles.sideScope} aria-live="polite">{scope}</p>
    <div className={styles.resultChoices} role="group" aria-label={`Consultar resultados · ${scope}`}>
      {(['W','D','L'] as const).map(result => {
        const matches = selectedLine.filter(p => p.result === result).reverse();
        const label = result === 'W' ? 'Victorias' : result === 'D' ? 'Empates' : 'Derrotas';
        const title = label + suffix;
        return <div key={result} className={styles.resultChoice} style={{'--res': colors[result]} as React.CSSProperties}><StatDetail className={styles.resultButton} label={`Ver ${title.toLowerCase()}: ${matches.length}`} title={title} summary={`${matches.length} ${matches.length === 1 ? 'partido' : 'partidos'}`} trigger={<><b>{matches.length}</b><span>{label}</span></>}>
          {matches.length ? <StatRows>{matches.map(p => <MatchStatRow key={p.match.id} match={p.match} detail={`${p.match.score!.home}–${p.match.score!.away}`}/>)}</StatRows> : <p className={styles.empty}>No hay partidos con este resultado.</p>}
        </StatDetail></div>;
      })}
    </div>
    <dl className={styles.sideMetrics}>
      <div><dt>Goles a favor</dt><dd>{selected.goalsFor}</dd></div>
      <div><dt>Goles en contra</dt><dd>{selected.goalsAgainst}</dd></div>
    </dl>
    <div className={styles.sideRates}>
      <div className={styles.rateLabel}><span>Porcentaje de victorias</span><b>{rate === null ? '—' : `${rate}%`}</b></div>
      <div className={styles.rateTrack} aria-hidden="true"><i style={{ width: `${rate ?? 0}%` }} /></div>
      {rate === null && <small className={styles.empty}>Aún no hay partidos jugados.</small>}
    </div>
  </div>;
}

export function PointsBlocks({ blocks }: { blocks: PointsBlock[] }) {
  if (!blocks.length) return <p className={styles.empty}>Todavía no hay jornadas con resultado.</p>;
  const complete = blocks.filter(b => b.complete);
  const recent = complete.at(-1), previous = complete.at(-2);
  const change = recent && previous && recent.start - previous.start === 5 ? recent.points - previous.points : null;
  return <div className={styles.pointsBlocks}>
    {blocks.map(block => <div key={block.start} className={styles.block}>
      <div><strong>Jornadas {block.start}–{block.end}</strong><b>{block.points}<small> / {block.possible} pts</small></b></div>
      <div className={styles.blockTrack}><i style={{ width: `${block.possible ? block.points / block.possible * 100 : 0}%` }} /></div>
      {!block.complete && <small>{block.played} {block.played === 1 ? 'partido jugado' : 'partidos jugados'} en este tramo</small>}
    </div>)}
    {change !== null && <div className={styles.blockTrend} data-tone={change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'}>{change > 0 ? <TrendingUp size={18} aria-hidden /> : change < 0 ? <TrendingDown size={18} aria-hidden /> : null}<span>{change === 0 ? 'Mismos puntos' : `${Math.abs(change)} ${Math.abs(change) === 1 ? 'punto' : 'puntos'} ${change > 0 ? 'más' : 'menos'}`} en el último tramo completo.</span></div>}
  </div>;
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
export function ScorerList({ scorers, limit = 5, highlight = true, empty = 'Todavía no hay goleadores registrados.' }: { scorers: LinkedScorer[]; limit?: number; highlight?: boolean; empty?: string }) {
  if (!scorers.length) return <p className={styles.empty}>{empty}</p>;
  const ranked = scorers.map((scorer, index) => ({ scorer, rank: index + 1 }));
  const shown = ranked.filter(item => item.rank <= limit || (highlight && item.scorer.teamId));
  return <ol className={styles.scorers}>{shown.map((item, i) => {
    const gap = i > 0 && item.rank - shown[i - 1]!.rank > 1;
    const row = <>
      <span className={styles.rank}>{item.rank}</span>
      <Crest name={item.scorer.club} club={Boolean(item.scorer.teamId)} size={26} />
      <span className={styles.scorerName}><strong>{item.scorer.name}</strong><small>{item.scorer.club} · {item.scorer.played} partidos{item.scorer.penalties ? ` · ${item.scorer.penalties} de penalti` : ''}</small></span>
      <b>{item.scorer.goals}</b>
    </>;
    return <li key={`${item.rank}-${item.scorer.name}`} className={highlight && item.scorer.teamId ? styles.ours : undefined} data-podium={item.rank <= 3 ? item.rank : undefined}>
      {gap && <span className={styles.gap} aria-hidden>···</span>}
      {item.scorer.playerId ? <Link className={styles.scorerRow} href={playerUrl(item.scorer.playerId)} aria-label={`Ver ficha de ${item.scorer.name}, ${item.scorer.goals} goles`}>{row}<ChevronRight className={styles.scorerChevron} size={16} aria-hidden /></Link> : <div className={styles.scorerRow}>{row}</div>}
    </li>;
  })}</ol>;
}
