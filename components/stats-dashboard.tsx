'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarCheck, Flame, Mountain, Shield, Target, Trophy, Undo2 } from 'lucide-react';
import {
  bestRun, firstGoal, goalPhases, PHASES, tally, weekendOf, weekends,
  type ClubStats, type StatMatch, type StatTeam, type Tally,
} from '../lib/club-stats';
import type { FormResult } from '../lib/models';
import { formLabel, formShort } from '../lib/stats';
import styles from './stats-dashboard.module.css';

const RESULTS: FormResult[] = ['W', 'D', 'L'];
const plural: Record<FormResult, string> = { W: 'Victorias', D: 'Empates', L: 'Derrotas' };
const num = (value: number, digits = 0) => value.toLocaleString('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits });
const signed = (value: number) => `${value > 0 ? '+' : ''}${num(value)}`;
const share = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;
const count = (value: number, one: string, many: string) => `${num(value)} ${value === 1 ? one : many}`;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** Sin toLocaleDateString: las abreviaturas cambian entre Node y los navegadores y rompían la hidratación. */
const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const matchTip = (match: StatMatch) => `${match.own}-${match.against} · ${formLabel[match.result]}\n${match.home ? 'En casa contra' : 'Fuera contra'} ${match.rival}\n${dayMonth(match.date)}`;
const vars = (values: Record<string, string | number>) => values as CSSProperties;

interface Row { team: StatTeam; matches: StatMatch[]; total: Tally }

function Block({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return <section className={styles.block}>
    <header className={styles.blockHead}><h2>{title}</h2>{lead && <p>{lead}</p>}</header>
    {children}
  </section>;
}

function TeamLink({ team }: { team: StatTeam }) {
  return <Link href={`/equipos/${team.id}`} className={styles.team}>{team.name}</Link>;
}

/** Reparto de victorias, empates y derrotas con el número dentro de cada tramo. */
function ResultSplit({ total, large = false }: { total: Tally; large?: boolean }) {
  return <div className={large ? `${styles.split} ${styles.splitLarge}` : styles.split} role="img"
    aria-label={RESULTS.map(key => `${plural[key]}: ${total[key]}`).join(', ')}>
    {RESULTS.filter(key => total[key] > 0).map(key => <span key={key} data-r={key} style={{ flexGrow: total[key] }}
      data-tip={`${plural[key]}: ${total[key]}\n${share(total[key], total.played)} % de ${count(total.played, 'partido', 'partidos')}`}>
      {share(total[key], total.played) >= 8 && total[key]}
    </span>)}
  </div>;
}

function ResultLegend() {
  return <p className={styles.legend}>{RESULTS.map(key => <span key={key}><i data-r={key} />{plural[key]}</span>)}</p>;
}

function GoalLegend({ reversed = false }: { reversed?: boolean }) {
  const scored = <span key="W"><i data-r="W" />Marcados</span>, conceded = <span key="L"><i data-r="L" />Encajados</span>;
  return <p className={styles.legend}>{reversed ? [conceded, scored] : [scored, conceded]}</p>;
}

function Summary({ total, rows }: { total: Tally; rows: Row[] }) {
  const ranked = rows.filter(row => row.team.league);
  const top = ranked.filter(row => row.team.league!.position <= 3);
  const leaders = top.filter(row => row.team.league!.position === 1);
  return <div className={styles.summary}>
    <div className={styles.hero}>
      <p className={styles.heroFigure}><strong>{share(total.W, total.played)}<small>%</small></strong>
        <span>de los partidos,<br />ganados</span></p>
      <ResultSplit total={total} large />
      <ResultLegend />
      <p className={styles.heroNote}>{count(total.played, 'partido jugado', 'partidos jugados')} por {count(rows.filter(row => row.total.played).length, 'equipo', 'equipos')}.</p>
    </div>
    <dl className={styles.kpis}>
      <div><dt>Goles marcados</dt><dd>{num(total.goalsFor)}</dd><dd>{num(total.goalsFor / total.played, 1)} por partido</dd></div>
      <div><dt>Goles encajados</dt><dd>{num(total.goalsAgainst)}</dd><dd>{num(total.goalsAgainst / total.played, 1)} por partido</dd></div>
      {ranked.length > 0 && <div><dt>Equipos entre los 3 primeros</dt><dd>{top.length}<small> de {ranked.length}</small></dd>
        <dd>{leaders.length ? `${count(leaders.length, 'va líder', 'van líderes')} de su grupo` : 'Ninguno va líder ahora mismo'}</dd></div>}
      <div><dt>Partidos sin encajar</dt><dd>{num(total.cleanSheets)}</dd><dd>{share(total.cleanSheets, total.played)} % de los jugados</dd></div>
    </dl>
  </div>;
}

/** Puesto de cada equipo en su grupo: cada casilla es un puesto, del primero (izquierda) al último. */
function Positions({ rows }: { rows: Row[] }) {
  const ranked = rows.filter(row => row.team.league)
    .sort((a, b) => a.team.league!.position - b.team.league!.position || b.team.league!.size - a.team.league!.size);
  if (!ranked.length) return <p className="empty">La federación todavía no ha publicado las clasificaciones.</p>;
  return <ol className={styles.positions}>{ranked.map(({ team }) => {
    const { position, size, gap, points } = team.league!;
    const distance = position === 1
      ? gap ? `+${gap} sobre el 2º` : 'empatado con el 2º'
      : gap ? `a ${gap} del líder` : 'empatado con el líder';
    return <li key={team.id} data-tip={`${team.name}: ${position}º de ${size}\n${count(points, 'punto', 'puntos')}, ${distance}`}>
      <TeamLink team={team} />
      <span className={styles.ladder} aria-hidden>{Array.from({ length: size }, (_, index) => <i key={index} data-own={index + 1 === position || undefined} />)}</span>
      <span className={styles.place}><b>{position}º</b> de {size}</span>
      <small>{distance}</small>
    </li>;
  })}</ol>;
}

/** Goles por partido de cada equipo: encajados hacia la izquierda, marcados hacia la derecha. */
function GoalBalance({ rows }: { rows: Row[] }) {
  const items = rows.filter(row => row.total.played).map(row => ({
    ...row, scored: row.total.goalsFor / row.total.played, conceded: row.total.goalsAgainst / row.total.played,
  })).sort((a, b) => (b.scored - b.conceded) - (a.scored - a.conceded));
  const max = Math.max(1, ...items.flatMap(item => [item.scored, item.conceded]));
  return <ol className={styles.balance}>{items.map(({ team, total, scored, conceded }) => <li key={team.id}
    data-tip={`${team.name}\n${total.goalsFor} marcados y ${total.goalsAgainst} encajados\nDiferencia: ${signed(total.goalsFor - total.goalsAgainst)} en ${count(total.played, 'partido', 'partidos')}`}>
    <TeamLink team={team} />
    <span className={styles.conceded}><b>{num(conceded, 1)}</b><i style={{ width: `${(conceded / max) * 80}%` }} /></span>
    <span className={styles.scored}><i style={{ width: `${(scored / max) * 80}%` }} /><b>{num(scored, 1)}</b></span>
  </li>)}</ol>;
}

/** Temporada completa: un fin de semana por columna, con el resumen del club arriba. */
function Season({ rows, columns }: { rows: Row[]; columns: string[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  // En pantallas estrechas se empieza por lo último jugado.
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth; }, [columns.length]);
  const visible = rows.filter(row => row.matches.length);
  const byWeek = columns.map(week => tally(visible.flatMap(row => row.matches.filter(match => weekendOf(match.date) === week))));
  const max = Math.max(1, ...byWeek.map(week => week.played));
  return <div className={`${styles.panel} ${styles.season}`}>
    <div ref={scroller} className={styles.seasonScroll} tabIndex={0} role="region" aria-label="Resultados de cada equipo, fin de semana a fin de semana">
      <table>
        <thead>
          <tr className={styles.weekBars}><th scope="row">Partidos ganados, empatados y perdidos</th>
            {byWeek.map((week, index) => <td key={columns[index]} data-tip={week.played ? `Fin de semana del ${dayMonth(columns[index])}\n${RESULTS.map(key => `${week[key]} ${plural[key].toLowerCase()}`).join(', ')}` : undefined}>
              <span className={styles.stack} style={vars({ '--h': week.played / max })}>
                {[...RESULTS].reverse().filter(key => week[key]).map(key => <i key={key} data-r={key} style={{ flexGrow: week[key] }}>{(week[key] / max) >= .16 && week[key]}</i>)}
              </span>
              <span className="sr-only">{RESULTS.map(key => `${week[key]} ${plural[key].toLowerCase()}`).join(', ')}</span>
            </td>)}</tr>
          <tr className={styles.weekDates}><th scope="col"><span className="sr-only">Equipo</span></th>{columns.map(week => <th scope="col" key={week}>{dayMonth(week)}</th>)}</tr>
        </thead>
        <tbody>{visible.map(({ team, matches }) => <tr key={team.id}>
          <th scope="row"><TeamLink team={team} /></th>
          {columns.map(week => <td key={week}>{matches.filter(match => weekendOf(match.date) === week).map(match =>
            <Link key={match.id} href={match.href} prefetch={false} className={styles.cell} data-r={match.result} data-tip={matchTip(match)}
              aria-label={`${formLabel[match.result]} ${match.own}-${match.against} ${match.home ? 'en casa contra' : 'fuera contra'} ${match.rival}`}>{match.own}-{match.against}</Link>)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <ResultLegend />
  </div>;
}

function HomeAway({ matches }: { matches: StatMatch[] }) {
  const sides = [{ label: 'En casa', total: tally(matches.filter(match => match.home)) }, { label: 'Fuera', total: tally(matches.filter(match => !match.home)) }];
  return <div className={styles.panel}>
    <h3>En casa y fuera</h3>
    <p className={styles.hint}>Porcentaje de partidos ganados en cada campo.</p>
    <div className={styles.sides}>{sides.map(({ label, total }) => <div key={label}>
      <p className={styles.sideHead}><span>{label}</span><strong>{total.played ? `${share(total.W, total.played)} %` : '–'}</strong></p>
      {total.played > 0 && <><ResultSplit total={total} />
        <p className={styles.small}>{num(total.goalsFor / total.played, 1)} goles marcados y {num(total.goalsAgainst / total.played, 1)} encajados por partido</p></>}
    </div>)}</div>
    <ResultLegend />
  </div>;
}

function Phases({ matches, teams }: { matches: StatMatch[]; teams: StatTeam[] }) {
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
      <GoalLegend />
      <p className={styles.small}>Con {count(detailed.length, 'partido', 'partidos')} cuya acta recoge el minuto de todos los goles.</p>
  </div>;
}

function FirstGoal({ matches }: { matches: StatMatch[] }) {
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

function Records({ rows, matches, columns }: { rows: Row[]; matches: StatMatch[]; columns: string[] }) {
  const teams = rows.map(row => row.team);
  const name = (match: StatMatch) => teams.find(team => team.id === match.teamId)?.name ?? '';
  const names = (list: StatTeam[]) => list.length > 2 ? `${list[0].name} y ${list.length - 1} equipos más` : list.map(team => team.name).join(' y ');
  const biggest = matches.filter(match => match.result === 'W').sort((a, b) => (b.own - b.against) - (a.own - a.against) || b.own - a.own)[0];
  const festival = [...matches].sort((a, b) => (b.own + b.against) - (a.own + a.against))[0];
  const wins = bestRun(matches, teams, match => match.result === 'W');
  const unbeaten = bestRun(matches, teams, match => match.result !== 'L');
  const cleanest = Math.max(0, ...rows.map(row => row.total.cleanSheets));
  const weeks = columns.map(week => ({ week, total: tally(matches.filter(match => weekendOf(match.date) === week)) }));
  const best = weeks.sort((a, b) => b.total.W - a.total.W || b.total.W / b.total.played - a.total.W / a.total.played)[0];
  const items = [
    biggest && { icon: Trophy, title: 'Mayor goleada', value: `${biggest.own}-${biggest.against}`, detail: `${name(biggest)} contra ${biggest.rival}`, href: biggest.href },
    festival && festival.own + festival.against > 0 && { icon: Target, title: 'Partido con más goles', value: `${festival.own}-${festival.against}`, detail: `${name(festival)} contra ${festival.rival}`, href: festival.href },
    wins.value > 1 && { icon: Flame, title: 'Más victorias seguidas', value: num(wins.value), detail: names(wins.teams) },
    unbeaten.value > 1 && { icon: Mountain, title: 'Más partidos sin perder', value: num(unbeaten.value), detail: names(unbeaten.teams) },
    cleanest > 0 && { icon: Shield, title: 'Más partidos sin encajar', value: num(cleanest), detail: names(rows.filter(row => row.total.cleanSheets === cleanest).map(row => row.team)) },
    best && best.total.W > 0 && { icon: CalendarCheck, title: 'Mejor fin de semana', value: count(best.total.W, 'victoria', 'victorias'), detail: `${dayMonth(best.week)}, en ${count(best.total.played, 'partido', 'partidos')}` },
  ].filter(item => !!item);
  return <ul className={styles.records}>{items.map(({ icon: Icon, title, value, detail, ...item }) => <li key={title}>
    <Icon size={22} aria-hidden /><span>{title}</span><strong>{value}</strong>
    {'href' in item && item.href ? <Link href={item.href}>{detail}</Link> : <small>{detail}</small>}
  </li>)}</ul>;
}

const COLUMNS: { key: string; label: string; title: string; value: (row: Row) => number; show?: (row: Row) => ReactNode; ascending?: boolean }[] = [
  { key: 'position', label: 'Puesto', title: 'Puesto en su grupo', value: row => row.team.league?.position ?? 99, show: row => row.team.league ? `${row.team.league.position}º` : '–', ascending: true },
  { key: 'played', label: 'PJ', title: 'Partidos jugados', value: row => row.total.played },
  { key: 'W', label: 'G', title: 'Ganados', value: row => row.total.W },
  { key: 'D', label: 'E', title: 'Empatados', value: row => row.total.D },
  { key: 'L', label: 'P', title: 'Perdidos', value: row => row.total.L },
  { key: 'rate', label: '% G', title: 'Porcentaje de partidos ganados', value: row => row.total.played ? row.total.W / row.total.played : 0, show: row => row.total.played ? `${share(row.total.W, row.total.played)} %` : '–' },
  { key: 'for', label: 'GF', title: 'Goles a favor', value: row => row.total.goalsFor },
  { key: 'against', label: 'GC', title: 'Goles en contra', value: row => row.total.goalsAgainst, ascending: true },
  { key: 'diff', label: 'Dif.', title: 'Diferencia de goles', value: row => row.total.goalsFor - row.total.goalsAgainst, show: row => signed(row.total.goalsFor - row.total.goalsAgainst) },
  { key: 'clean', label: 'Sin encajar', title: 'Partidos sin encajar', value: row => row.total.cleanSheets },
];

function TeamTable({ rows, season }: { rows: Row[]; season: string }) {
  const [sort, setSort] = useState<{ key: string; ascending: boolean } | null>(null);
  const column = COLUMNS.find(item => item.key === sort?.key);
  const sorted = sort && column ? [...rows].sort((a, b) => (column.value(a) - column.value(b)) * (sort.ascending ? 1 : -1)) : rows;
  return <div className={`${styles.panel} ${styles.tablePanel}`} tabIndex={0} role="region" aria-label="Números de cada equipo"><table>
    <caption className="sr-only">Números de cada equipo, temporada {season}</caption>
    <thead><tr><th scope="col">Equipo</th>{COLUMNS.map(item => {
      const active = sort?.key === item.key;
      const Arrow = sort?.ascending ? ArrowUp : ArrowDown;
      return <th key={item.key} scope="col" aria-sort={active ? sort.ascending ? 'ascending' : 'descending' : undefined}>
        <button type="button" title={item.title} onClick={() => setSort({ key: item.key, ascending: active ? !sort.ascending : Boolean(item.ascending) })}>{item.label}{active && <Arrow size={12} aria-hidden />}</button>
      </th>;
    })}<th scope="col">Últimos 5</th></tr></thead>
    <tbody>{sorted.map(row => <tr key={row.team.id}>
      <th scope="row"><TeamLink team={row.team} /></th>
      {COLUMNS.map(item => <td key={item.key} data-sorted={sort?.key === item.key || undefined}>{item.show ? item.show(row) : num(item.value(row))}</td>)}
      <td><span className={styles.form}>{row.matches.slice(-5).map(match => <i key={match.id} data-r={match.result} data-tip={matchTip(match)}>{formShort[match.result]}</i>)}</span></td>
    </tr>)}</tbody>
  </table></div>;
}

interface Tip { text: string; x: number; y: number; below: boolean }

/** Panel de estadísticas de equipos: un filtro de categoría arriba y todo lo demás responde a él. */
export function StatsDashboard({ data }: { data: ClubStats }) {
  const [category, setCategory] = useState('');
  const [tip, setTip] = useState<Tip | null>(null);
  const rows = useMemo(() => data.teams.filter(team => !category || team.categoryId === category).map((team): Row => {
    const matches = data.matches.filter(match => match.teamId === team.id);
    return { team, matches, total: tally(matches) };
  }), [data, category]);
  const teams = rows.map(row => row.team);
  const matches = useMemo(() => {
    const ids = new Set(rows.map(row => row.team.id));
    return data.matches.filter(match => ids.has(match.teamId));
  }, [data.matches, rows]);
  const columns = useMemo(() => weekends(matches), [matches]);
  const total = tally(matches);
  const withMinutes = matches.some(match => match.goals);

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', hide, { capture: true });
  }, [tip]);

  /** Un solo globo para todos los gráficos: lo enseña cualquier marca con data-tip, con ratón, dedo o teclado. */
  function showTip(event: PointerEvent | FocusEvent) {
    const mark = (event.target as Element).closest<HTMLElement>('[data-tip]');
    if (!mark?.dataset.tip) { if (tip) setTip(null); return; }
    const box = mark.getBoundingClientRect();
    const half = Math.min(130, window.innerWidth / 2 - 8);
    const center = 'clientX' in event && box.width > 160 ? event.clientX : box.left + box.width / 2;
    const below = box.top < 170;
    setTip({ text: mark.dataset.tip, x: Math.min(window.innerWidth - half - 8, Math.max(half + 8, center)), y: below ? box.bottom + 8 : box.top - 8, below });
  }

  return <div className={styles.dashboard} onPointerOver={showTip} onPointerLeave={() => setTip(null)} onFocus={showTip} onBlur={() => setTip(null)}>
    <div className={styles.filter}>
      <div className="chips" role="group" aria-label="Categoría">
        {[{ id: '', name: 'Todo el club' }, ...data.categories].map(item => <button key={item.id || 'all'} type="button" aria-pressed={category === item.id} onClick={() => { setTip(null); setCategory(item.id); }}>{item.name}</button>)}
      </div>
    </div>

    {total.played === 0 ? <p className="empty">Las estadísticas aparecerán en cuanto se juegue el primer partido.</p> : <>
      <section aria-label="Resumen de la temporada"><Summary total={total} rows={rows} /></section>

      <div className={styles.pair}>
        <Block title="Puesto en la liga" lead="Cada casilla es un puesto. Cuanto más a la izquierda, más arriba."><div className={styles.panel}><Positions rows={rows} /></div></Block>
        <Block title="Goles por partido" lead="Ordenados del equipo con mejor diferencia al que peor la tiene."><div className={styles.panel}><GoalLegend reversed /><GoalBalance rows={rows} /></div></Block>
      </div>

      <Block title="La temporada, fin de semana a fin de semana" lead="Pulsa un resultado para abrir el partido. El primer número es siempre el del Retuerto.">
        <Season rows={rows} columns={columns} />
      </Block>

      <Block title="Cómo se ganan los partidos">
        <div className={styles.trio}><HomeAway matches={matches} />{withMinutes && <><Phases matches={matches} teams={teams} /><FirstGoal matches={matches} /></>}</div>
        {!withMinutes && <p className={styles.note}>En esta categoría la federación no publica el minuto de los goles, así que no se puede saber cuándo llegan ni quién marca primero.</p>}
      </Block>

      <Block title="Récords de la temporada"><Records rows={rows} matches={matches} columns={columns} /></Block>

      <Block title="Todos los números" lead="Pulsa una columna para ordenar."><TeamTable rows={rows} season={data.season} /></Block>
    </>}

    {tip && <div className={styles.tip} data-below={tip.below || undefined} style={{ left: tip.x, top: tip.y }} aria-hidden>
      {tip.text.split('\n').map((line, index) => index ? <span key={index}>{line}</span> : <strong key={index}>{line}</strong>)}
    </div>}
  </div>;
}
