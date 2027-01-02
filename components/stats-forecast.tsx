'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ClubStats, NextMatch, StatTeam } from '../lib/club-stats';
import { zoneLabels, type StandingZone } from '../lib/standing-zones';
import { count, dayMonth, num, vars } from './stats-format';
import { Crest } from './players';
import styles from './stats-forecast.module.css';

const ZONES: StandingZone[] = ['promotion', 'playoff', 'relegation'];
const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** Nunca «0 %» ni «100 %»: que no salga en 4.000 simulaciones no quiere decir que sea imposible. */
export const chance = (value: number) => value < .01 ? '<1 %' : value > .99 ? '>99 %' : `${Math.round(value * 100)} %`;
const inZone = (team: StatTeam, zone: StandingZone) => (team.zones[zone] ?? []).reduce((sum, position) => sum + (team.forecast?.positions[position - 1] ?? 0), 0);
const range = ({ low, high }: { low: number; high: number }) => low === high ? `${low}º` : `${low}º a ${high}º`;

/** Lo más relevante que se juega el equipo, en una frase corta. */
function stake(team: StatTeam) {
  if (!team.forecast) return null;
  const options = [
    { label: 'ascenso', value: inZone(team, 'promotion') },
    { label: 'promoción', value: inZone(team, 'playoff') },
    { label: 'descenso', value: inZone(team, 'relegation') },
    ...(team.zones.promotion ? [] : [{ label: 'acabar 1º', value: team.forecast.positions[0] }]),
  ].filter(item => item.value >= .05).sort((a, b) => b.value - a.value);
  return options[0] ?? null;
}

/** Ancho real de un elemento: los gráficos se dibujan a tamaño real para que el texto no encoja. */
export function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => { if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width)); });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Camino en la tabla hasta hoy y abanico de puestos en los que puede acabar. */
function PathChart({ team, tall = false }: { team: StatTeam; tall?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const { path, league, forecast } = team;
  if (!league || path.length < 2) return <div ref={ref}><p className="empty">Todavía no hay jornadas suficientes para dibujar su camino en la tabla.</p></div>;
  const size = league.size, compact = width < 480;
  const left = 30, bars = forecast ? compact ? 74 : 130 : 14, top = 12, bottom = 30, height = Math.max(tall && !compact ? 390 : 250, Math.min(tall ? 402 : 380, size * 20 + 42));
  const right = width - bars, rounds = Math.max(team.rounds, path.at(-1)!.round);
  const x = (round: number) => left + ((round - 1) / Math.max(1, rounds - 1)) * (right - left - 10);
  const step = (height - top - bottom) / size, y = (position: number) => top + (position - .5) * step;
  const last = path.at(-1)!, end = right - 10;
  const line = path.map((point, index) => `${index ? 'L' : 'M'}${x(point.round).toFixed(1)},${y(point.position).toFixed(1)}`).join('');
  const ticks = size <= 8 ? Array.from({ length: size }, (_, i) => i + 1) : [1, ...[5, 10, 15].filter(tick => tick < size - 1), size];
  const best = Math.max(...(forecast?.positions ?? [0]));
  return <div ref={ref} className={styles.path}>
    <svg width={width} height={height} role="img" aria-label={`${team.name}: ${path.map(point => `jornada ${point.round}, ${point.position}º`).join('; ')}.${forecast ? ` Pronóstico final: del ${range(forecast.range)}.` : ''}`}>
      {ZONES.map(zone => (team.zones[zone] ?? []).filter(position => position <= size).map(position =>
        <rect key={position} x={left} y={top + (position - 1) * step} width={end - left} height={step} className={styles[zone]} />))}
      {ticks.map(tick => <g key={tick}><line x1={left} x2={end} y1={y(tick)} y2={y(tick)} className={styles.gridLine} /><text x={left - 8} y={y(tick) + 4} textAnchor="end">{tick}º</text></g>)}
      {forecast && <>
        <path className={styles.cone} d={`M${x(last.round)},${y(last.position)}L${end},${y(forecast.range.low) - step / 2}L${end},${y(forecast.range.high) + step / 2}Z`} />
        {forecast.positions.map((value, index) => value >= .005 && <g key={index} data-tip={`${chance(value)} de acabar ${index + 1}º`}>
          <rect x={end} y={top + index * step} width={bars} height={step} fill="transparent" />
          <rect className={styles.odds} x={end + 2} y={top + index * step + 1} width={Math.max(2, (value / best) * (bars - 46))} height={Math.max(3, step - 2)} rx={2} />
          {(value >= .05 || value === best) && step >= 11 && <text className={styles.oddsLabel} x={end + 8 + Math.max(2, (value / best) * (bars - 46))} y={y(index + 1) + 4}>{chance(value)}</text>}
        </g>)}
      </>}
      <path className={styles.line} d={line} pathLength={1} />
      {path.map(point => <g key={point.round} data-tip={`Jornada ${point.round}\n${point.position}º en la tabla`}>
        <rect x={x(point.round) - 9} y={top} width={18} height={height - top - bottom} fill="transparent" />
        {point === last && <circle className={styles.now} cx={x(point.round)} cy={y(point.position)} r={6} />}
      </g>)}
      <text x={left} y={height - 8}>{compact ? 'J1' : 'Jornada 1'}</text>
      {x(last.round) - left > (compact ? 40 : 90) && end - x(last.round) > 44 && <text x={x(last.round)} y={height - 8} textAnchor="middle" className={styles.strong}>Hoy</text>}
      <text x={end} y={height - 8} textAnchor={forecast ? 'middle' : 'end'}>Final</text>
    </svg>
    <p className={styles.key}>
      <span><i className={styles.keyLine} />Puesto hasta hoy</span>
      {forecast && <span><i className={styles.keyOdds} />Dónde puede acabar</span>}
      {ZONES.filter(zone => team.zones[zone]?.length).map(zone => <span key={zone}><i className={styles[`key_${zone}`]} />{zoneLabels[zone]}</span>)}
    </p>
  </div>;
}

/** Fecha sin toLocaleString: la hora oficial ya viene en el texto ISO y así no depende del navegador. */
const when = (match: NextMatch) => `${WEEKDAYS[new Date(`${match.date.slice(0, 10)}T00:00:00Z`).getUTCDay()]} ${dayMonth(match.date)}${match.timeTbd ? '' : `, ${match.date.slice(11, 16)}`}`;

function ChanceBar({ value }: { value: NonNullable<NextMatch['chance']> }) {
  return <span className={styles.chance} role="img" aria-label={`Ganar ${chance(value.W)}, empatar ${chance(value.D)}, perder ${chance(value.L)}`}>
    {(['W', 'D', 'L'] as const).map(key => <span key={key} data-r={key} style={{ flexGrow: value[key] }}>{value[key] >= .13 && `${Math.round(value[key] * 100)} %`}</span>)}
  </span>;
}

function MatchRow({ match, team }: { match: NextMatch; team?: StatTeam }) {
  return <li><Link href={match.href} className={styles.match}>
    <Crest name={match.rival} size={34} />
    <span className={styles.matchText}>{team && <b>{team.name}</b>}<span>{match.home ? 'Recibe a' : 'Visita a'} <strong>{match.rival}</strong></span><small>{when(match)}</small></span>
    {match.chance && <ChanceBar value={match.chance} />}
  </Link></li>;
}

/** Dureza de lo que queda: puntos por partido de los rivales pendientes frente a los ya jugados. */
function Schedule({ schedule }: { schedule: NonNullable<StatTeam['schedule']> }) {
  const change = schedule.left - schedule.faced;
  const bar = (label: string, value: number, own = false) => <div><dt>{label}</dt><dd style={vars({ '--v': `${(value / 3) * 100}%` })}><i data-own={own || undefined} />{num(value, 2)}</dd></div>;
  return <div className={styles.schedule}>
    <h4>{Math.abs(change) < .1 ? 'Le queda un calendario parecido' : change > 0 ? 'Le queda lo más difícil' : 'Le queda un calendario más fácil'}</h4>
    <p className={styles.sub}>Puntos por partido que llevan sus rivales, de media. Faltan {count(schedule.games, 'partido', 'partidos')}.</p>
    <dl className={styles.versus}>{bar('Rivales ya jugados', schedule.faced)}{bar('Rivales que quedan', schedule.left, true)}</dl>
  </div>;
}

/** Con `solo`, un único equipo: sin lista, el camino a la izquierda y lo que viene a la derecha. `children` completa la lista corta. */
export function ForecastExplorer({ teams, selected, onSelect, onFilter, solo = false, children }: {
  teams: StatTeam[]; selected: StatTeam; onSelect: (id: string) => void; onFilter: (id: string) => void; solo?: boolean; children?: ReactNode;
}) {
  const detail = useRef<HTMLDivElement>(null);
  const predicts = teams.some(team => team.forecast);
  const { league, forecast } = selected;
  const choose = (id: string) => {
    onSelect(id);
    if (window.innerWidth < 1000) detail.current?.scrollIntoView({ block: 'start' });
  };
  const facts = forecast ? [
    selected.zones.promotion ? { label: zoneLabels.promotion, value: chance(inZone(selected, 'promotion')) } : { label: 'Acabar 1º', value: chance(forecast.positions[0]) },
    ...(selected.zones.playoff?.length ? [{ label: zoneLabels.playoff, value: chance(inZone(selected, 'playoff')) }] : []),
    ...(selected.zones.relegation?.length ? [{ label: zoneLabels.relegation, value: chance(inZone(selected, 'relegation')) }] : []),
    { label: 'Puntos al final', value: num(forecast.points.mid), detail: `entre ${forecast.points.low} y ${forecast.points.high}` },
  ] : [];
  const upcoming = selected.next.slice(0, solo ? 5 : 3);
  const coming = upcoming.length > 0 && <><ul className={styles.matches}>{upcoming.map(match => <MatchRow key={match.id} match={match} />)}</ul>{upcoming.some(match => match.chance) && <ChanceKey />}</>;
  const aside = solo && (coming || selected.schedule);
  return <div className={styles.explorer} data-solo={solo ? aside ? 'two' : 'one' : undefined}>
    {!solo && <div className={styles.side}><div className={styles.list}>
      <p className={styles.listHead} aria-hidden><span>Equipo</span><span>Del primero al último</span><span>Hoy</span><span>{predicts && 'Se juega'}</span></p>
      <ul>{teams.map(team => {
        const place = team.league, option = stake(team), max = Math.max(...(team.forecast?.positions ?? [1]));
        return <li key={team.id}><button type="button" aria-pressed={team.id === selected.id} onClick={() => choose(team.id)}
          data-tip={place ? `${team.name}: ${place.position}º de ${place.size}\n${team.forecast ? `Acabará, casi seguro, del ${range(team.forecast.range)}` : count(place.points, 'punto', 'puntos')}` : undefined}>
          <strong>{team.name}</strong>
          {place ? <>
            <span className={styles.ladder} aria-hidden>{Array.from({ length: place.size }, (_, index) => <i key={index} data-now={index + 1 === place.position || undefined}
              style={vars({ '--p': team.forecast ? Math.round(((team.forecast.positions[index] ?? 0) / max) * 100) : 0 })} />)}</span>
            <span className={styles.place}><b>{place.position}º</b><small> de {place.size}</small></span>
          </> : <><span /><span className={styles.place}>–</span></>}
          <span className={styles.stake}>{option ? <><b>{chance(option.value)}</b> {option.label}</> : team.forecast ? `Del ${range(team.forecast.range)}` : ''}</span>
        </button></li>;
      })}</ul>
      <p className={styles.key}><span><i className={styles.keyNow} />Puesto de hoy</span>{predicts && <span><i className={styles.keyOdds} />Dónde puede acabar: más intenso, más probable</span>}</p>
    </div>{children}</div>}
    <div ref={detail} className={styles.detail} aria-live="polite">
      <header><div><h3>{solo ? 'Su camino en la tabla' : selected.name}</h3><p>{solo ? 'Puesto tras cada jornada y dónde puede terminar.' : league?.name}</p></div>
        {!solo && <span className={styles.links}><button type="button" className={styles.more} onClick={() => onFilter(selected.id)}>Todas sus estadísticas <ArrowRight size={15} aria-hidden /></button>
          <Link href={`/equipos/${selected.id}`} className={styles.more}>Ver equipo <ArrowRight size={15} aria-hidden /></Link></span>}</header>
      {facts.length > 0 && <dl className={styles.facts}>{facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd>{'detail' in fact && <dd>{fact.detail}</dd>}</div>)}</dl>}
      <PathChart key={selected.id} team={selected} tall={solo} />
      {!forecast && <p className={styles.note}>Ahora mismo no hay pronóstico: faltan resultados para calcularlo o la liga ya ha terminado.</p>}
      {!solo && coming && <><h4>Próximos partidos</h4>{coming}</>}
    </div>
    {aside && <div className={styles.card}>
      {coming && <><h3>Próximos partidos</h3>{coming}</>}
      {selected.schedule && <Schedule schedule={selected.schedule} />}
    </div>}
  </div>;
}

function ChanceKey() {
  return <p className={styles.key}><span><i data-r="W" />Ganar</span><span><i data-r="D" />Empatar</span><span><i data-r="L" />Perder</span></p>;
}

/** Partidos por jugar de los equipos con pronóstico: la primera tanda de cada uno o, con `limit`, los más cercanos. */
export function Upcoming({ teams, limit: most }: { teams: StatTeam[]; limit?: number }) {
  const all = teams.flatMap(team => team.next.filter(match => match.chance).map(match => ({ team, match }))).sort((a, b) => a.match.date.localeCompare(b.match.date));
  if (!all.length) return null;
  const limit = Date.parse(all[0].match.date) + 4 * 86_400_000;
  const seen = new Set<string>();
  const list = most ? all.slice(0, most) : all.filter(({ team, match }) => Date.parse(match.date) < limit && !seen.has(team.id) && Boolean(seen.add(team.id)));
  const wins = list.reduce((sum, item) => sum + item.match.chance!.W, 0);
  return <div className={styles.card}>
    <h3>{most ? 'Próximos partidos' : 'La próxima jornada'}</h3>
    <p className={styles.sub}>Lo esperable: {num(wins, 1)} victorias en {count(list.length, 'partido', 'partidos')}.</p>
    <ul className={styles.matches}>{list.map(({ team, match }) => <MatchRow key={match.id} match={match} team={team} />)}</ul>
    <ChanceKey />
  </div>;
}

/** Cuánto acierta el pronóstico: aciertos frente a la regla más simple y calibración. */
export function ModelCheck({ check, wide = false }: { check: ClubStats['check']; wide?: boolean }) {
  if (check.matches < 50) return null;
  const hits = Math.round((check.hits / check.matches) * 100), simple = Math.round((check.homeHits / check.matches) * 100);
  return <div className={styles.card} data-wide={wide || undefined}>
    <div><h3>¿Acierta el pronóstico?</h3>
    <p className={styles.sub}>Lo hemos puesto a prueba con {num(check.matches)} partidos ya jugados en nuestras ligas, sabiendo solo lo ocurrido antes de cada uno.</p>
    <dl className={styles.versus}>
      <div><dt>Nuestro pronóstico acierta</dt><dd style={vars({ '--v': `${hits}%` })}><i data-own />{hits} %</dd></div>
      <div><dt>Decir siempre «gana el de casa»</dt><dd style={vars({ '--v': `${simple}%` })}><i />{simple} %</dd></div>
    </dl></div>
    <div><h4>Cuando decimos… ¿cuántas veces pasa?</h4>
    <table className={styles.calibration}>
      <thead><tr><th scope="col">Decimos</th><th scope="col">Pasa</th><th scope="col"><span className="sr-only">Comparación</span></th></tr></thead>
      <tbody>{check.bins.filter(bin => bin.count >= 20).map(bin => <tr key={bin.from} data-tip={`${num(bin.count)} pronósticos entre el ${Math.round(bin.from * 100)} y el ${Math.round(bin.from * 100) + 20} %`}>
        <td>{Math.round(bin.predicted * 100)} %</td><td><b>{Math.round(bin.observed * 100)} %</b></td>
        <td><span className={styles.dumbbell} aria-hidden><i style={{ left: `${bin.predicted * 100}%` }} /><i data-real style={{ left: `${bin.observed * 100}%` }} /></span></td>
      </tr>)}</tbody>
    </table></div>
    <details className={styles.how} open={wide || undefined}><summary>Cómo se calcula</summary>
      <p>Medimos el ataque y la defensa de cada equipo con todos los resultados de su grupo, según a quién se ha enfrentado y si jugaba en casa. Con esas fuerzas simulamos 4.000 veces los partidos que faltan y contamos en qué puesto acaba.</p>
      <p>No sabe de lesiones, fichajes ni aplazamientos, y desempata por diferencia de goles. Las plazas de ascenso y descenso son las de las bases de la federación, sin contar los arrastres de otras categorías. Es una orientación, no una promesa.</p>
    </details>
  </div>;
}
