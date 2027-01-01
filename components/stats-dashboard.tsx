'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarCheck, Check, Flame, Mountain, Shield, Shirt, Target, Trophy, Undo2 } from 'lucide-react';
import {
  bestRun, firstGoal, goalPhases, PHASES, tally, weekendOf, weekends,
  type ClubStats, type StatMatch, type StatTeam, type Tally,
} from '../lib/club-stats';
import type { FormResult } from '../lib/models';
import { formLabel, formShort } from '../lib/stats';
import { FilterMenu, tint } from './filter-menu';
import { useFavorites } from './preferences';
import { ForecastExplorer, ModelCheck, Upcoming } from './stats-forecast';
import { count, dayMonth, month, num, share, signed, vars } from './stats-format';
import { StrengthTable } from './stats-strength';
import styles from './stats-dashboard.module.css';

const RESULTS: FormResult[] = ['W', 'D', 'L'];
const plural: Record<FormResult, string> = { W: 'Victorias', D: 'Empates', L: 'Derrotas' };
const matchTip = (match: StatMatch) => `${match.own}-${match.against} · ${formLabel[match.result]}\n${match.home ? 'En casa contra' : 'Fuera contra'} ${match.rival}\n${dayMonth(match.date)}`;

interface Row { team: StatTeam; matches: StatMatch[]; total: Tally }

function Block({ id, title, lead, children }: { id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return <section id={id} className={styles.block}>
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

function GoalLegend() {
  return <p className={styles.legend}><span><i data-r="W" />Marcados</span><span><i data-r="L" />Encajados</span></p>;
}

/** El pulso de la temporada: una barra por partido, en orden. Hacia arriba se gana y hacia abajo se pierde, tanto como la diferencia de goles. */
function Pulse({ matches, teams }: { matches: StatMatch[]; teams: StatTeam[] }) {
  const names = new Map(teams.map(team => [team.id, team.name]));
  const max = Math.min(8, Math.max(1, ...matches.map(match => Math.abs(match.own - match.against))));
  const months = [...new Set(matches.map(match => match.date.slice(0, 7)))].map(key => ({ key, size: matches.filter(match => match.date.startsWith(key)).length }));
  return <figure className={styles.pulse}>
    <figcaption>Cada barra es un partido. Hacia arriba, victorias; hacia abajo, derrotas; cuanto más larga, más goles de diferencia.</figcaption>
    <div className={styles.pulseBars} role="img" aria-label={`${matches.length} partidos en orden. El detalle está en la tabla de la temporada.`}>{matches.map((match, index) => {
      const diff = match.own - match.against;
      return <Link key={match.id} href={match.href} prefetch={false} tabIndex={-1} data-tip={`${names.get(match.teamId)} ${match.own}-${match.against}\n${match.home ? 'En casa contra' : 'Fuera contra'} ${match.rival}\n${dayMonth(match.date)}`}>
        <i data-r={match.result} style={vars({ '--v': Math.min(1, Math.abs(diff) / max), '--i': index / matches.length })} />
      </Link>;
    })}</div>
    <p className={styles.months} aria-hidden>{months.map(item => <span key={item.key} style={{ flexGrow: item.size }}>{month(`${item.key}-01`)}</span>)}</p>
  </figure>;
}

function Summary({ total, rows, matches }: { total: Tally; rows: Row[]; matches: StatMatch[] }) {
  const ranked = rows.filter(row => row.team.league);
  const top = ranked.filter(row => row.team.league!.position <= 3);
  const leaders = top.filter(row => row.team.league!.position === 1);
  return <div className={styles.hero}>
    <div className={styles.heroMain}>
      <p className={styles.heroFigure}><strong>{share(total.W, total.played)}<small>%</small></strong>
        <span>de los partidos,<br />ganados</span></p>
      <ResultSplit total={total} large />
      <ResultLegend />
    </div>
    <dl className={styles.kpis}>
      <div><dt>Partidos jugados</dt><dd>{num(total.played)}</dd><dd>{count(rows.filter(row => row.total.played).length, 'equipo', 'equipos')}</dd></div>
      <div><dt>Goles marcados</dt><dd>{num(total.goalsFor)}</dd><dd>{num(total.goalsFor / total.played, 1)} por partido, y {num(total.goalsAgainst / total.played, 1)} encajados</dd></div>
      {ranked.length > 0 && <div><dt>Entre los 3 primeros</dt><dd>{top.length}<small> de {ranked.length}</small></dd>
        <dd>{leaders.length ? `${count(leaders.length, 'va líder', 'van líderes')} de su grupo` : 'Ninguno va líder ahora mismo'}</dd></div>}
      <div><dt>Partidos sin encajar</dt><dd>{num(total.cleanSheets)}</dd><dd>{share(total.cleanSheets, total.played)} % de los jugados</dd></div>
    </dl>
    <Pulse matches={matches} teams={rows.map(row => row.team)} />
  </div>;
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
        <tbody>{visible.map(({ team, matches }) => <tr key={team.id} className={styles.catRow} style={vars({ '--cat': team.color })}>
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
    <tbody>{sorted.map(row => <tr key={row.team.id} className={styles.catRow} style={vars({ '--cat': row.team.color })}>
      <th scope="row"><TeamLink team={row.team} /></th>
      {COLUMNS.map(item => <td key={item.key} data-sorted={sort?.key === item.key || undefined}>{item.show ? item.show(row) : num(item.value(row))}</td>)}
      <td><span className={styles.form}>{row.matches.slice(-5).map(match => <i key={match.id} data-r={match.result} data-tip={matchTip(match)}>{formShort[match.result]}</i>)}</span></td>
    </tr>)}</tbody>
  </table></div>;
}

const SECTIONS = [['pronostico', 'Pronóstico'], ['fuerza', 'Fuerza'], ['temporada', 'Temporada'], ['claves', 'Claves'], ['records', 'Récords'], ['numeros', 'Números']] as const;

interface Tip { text: string; x: number; y: number; below: boolean }

/** Coloca el globo sobre la marca, o debajo si arriba no cabe; en marcas anchas sigue al puntero. */
function placeTip(mark: Element, pointer?: number): Tip {
  const box = mark.getBoundingClientRect();
  const half = Math.min(130, window.innerWidth / 2 - 8);
  const center = pointer !== undefined && box.width > 160 ? pointer : box.left + box.width / 2;
  const below = box.top < 170;
  return { text: mark.getAttribute('data-tip') ?? '', x: Math.min(window.innerWidth - half - 8, Math.max(half + 8, center)), y: below ? box.bottom + 8 : box.top - 8, below };
}

/** Filtro de categoría: una lista desplegable, cada categoría con su color y cuántos equipos tiene. */
function CategoryPicker({ data, value, onChange }: { data: ClubStats; value: string; onChange: (id: string) => void }) {
  const options = data.categories.map(item => {
    const teams = data.teams.filter(team => team.categoryId === item.id);
    return { ...item, color: teams[0]?.color, size: teams.length };
  });
  const current = options.find(item => item.id === value);
  return <FilterMenu name="Categoría" className={styles.picker} label={current?.name ?? 'Todo el club'} color={current?.color} icon={<Shirt size={18} aria-hidden />}>
    {[{ id: '', name: 'Todo el club', color: undefined, size: data.teams.length }, ...options].map(item =>
      <button key={item.id || 'all'} type="button" className={styles.option} style={tint(item.color)} aria-pressed={value === item.id} onClick={() => onChange(item.id)}>
        <strong>{item.name}</strong><small>{count(item.size, 'equipo', 'equipos')}</small>{value === item.id && <Check size={18} aria-hidden />}
      </button>)}
  </FilterMenu>;
}

/** Panel de estadísticas de equipos: un filtro de categoría arriba y todo lo demás responde a él. */
export function StatsDashboard({ data }: { data: ClubStats }) {
  const [category, setCategory] = useState('');
  const [tip, setTip] = useState<Tip | null>(null);
  const [chosen, setChosen] = useState('');
  const [favorite] = useFavorites();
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
  // Equipo destacado: el que se elige; si no, el favorito del dispositivo; si no, el primero de la lista.
  const selected = teams.find(team => team.id === chosen) ?? teams.find(team => team.id === favorite) ?? teams[0];
  const predicts = teams.some(team => team.forecast);
  const withMinutes = matches.some(match => match.goals);

  useEffect(() => {
    if (!tip) return;
    const hide = () => {
      // Al llegar con el teclado, el navegador mueve la página hasta la marca: el globo la sigue en vez de cerrarse.
      const mark = document.activeElement;
      setTip(mark instanceof Element && mark.matches('[data-tip]:focus-visible') ? placeTip(mark) : null);
    };
    window.addEventListener('scroll', hide, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', hide, { capture: true });
  }, [tip]);

  /** Un solo globo para todos los gráficos: lo enseña cualquier marca con data-tip, con ratón, dedo o teclado. */
  function showTip(event: PointerEvent | FocusEvent) {
    const mark = (event.target as Element).closest<HTMLElement>('[data-tip]');
    if (!mark?.dataset.tip) { if (tip) setTip(null); return; }
    setTip(placeTip(mark, 'clientX' in event ? event.clientX : undefined));
  }

  return <div className={styles.dashboard} onPointerOver={showTip} onPointerLeave={() => setTip(null)} onFocus={showTip} onBlur={() => setTip(null)}>
    <div className={styles.filter}>
      <CategoryPicker data={data} value={category} onChange={id => { setTip(null); setCategory(id); }} />
      <nav aria-label="Secciones de estadísticas">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{id === 'pronostico' && !predicts ? 'Equipos' : label}</a>)}</nav>
    </div>

    {total.played === 0 ? <p className="empty">Las estadísticas aparecerán en cuanto se juegue el primer partido.</p> : <>
      <section aria-label="Resumen de la temporada"><Summary total={total} rows={rows} matches={matches} /></section>

      {selected && <Block id="pronostico" title={predicts ? 'Dónde vamos a acabar' : 'Cómo va cada equipo'} lead={predicts ? 'Simulamos 4.000 veces lo que queda de liga. Elige un equipo para ver su camino y lo que tiene por delante.' : 'Elige un equipo para ver su camino en la tabla.'}>
        <ForecastExplorer teams={teams} selected={selected} onSelect={setChosen} />
        {predicts && <div className={styles.duo}><Upcoming teams={teams} /><ModelCheck check={data.check} /></div>}
      </Block>}

      <Block id="fuerza" title="Ataque y defensa" lead="Si cada equipo marca y encaja más o menos que un equipo normal de su grupo, teniendo en cuenta contra quién ha jugado. Barra verde, mejor que la media; roja, peor.">
        <StrengthTable rows={rows} categories={data.categories} />
      </Block>

      <Block id="temporada" title="La temporada, fin de semana a fin de semana" lead="Pulsa un resultado para abrir el partido. El primer número es siempre el del Retuerto.">
        <Season rows={rows} columns={columns} />
      </Block>

      <Block id="claves" title="Cómo se ganan los partidos">
        <div className={styles.trio}><HomeAway matches={matches} />{withMinutes && <><Phases matches={matches} teams={teams} /><FirstGoal matches={matches} /></>}</div>
        {!withMinutes && <p className={styles.note}>En esta categoría la federación no publica el minuto de los goles, así que no se puede saber cuándo llegan ni quién marca primero.</p>}
      </Block>

      <Block id="records" title="Récords de la temporada"><Records rows={rows} matches={matches} columns={columns} /></Block>

      <Block id="numeros" title="Todos los números" lead="Pulsa una columna para ordenar."><TeamTable rows={rows} season={data.season} /></Block>
    </>}

    {tip && <div className={styles.tip} data-below={tip.below || undefined} style={{ left: tip.x, top: tip.y }} aria-hidden>
      {tip.text.split('\n').map((line, index) => index ? <span key={index}>{line}</span> : <strong key={index}>{line}</strong>)}
    </div>}
  </div>;
}
