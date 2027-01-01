'use client';

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { Check, ChevronDown, Search, Users } from 'lucide-react';
import { playerUrl, type PlayerRow } from '../lib/players';
import { bySquadNumber, positionGroups, type Position } from '../lib/positions';
import type { TeamGroup } from '../lib/team-groups';
import { FilterMenu, Short, tint } from './filter-menu';
import { TeamPicker } from './team-picker';
import styles from './leaders.module.css';
import option from './where-picker.module.css';

const boards = [
  { key: 'goals', label: 'Goles' },
  { key: 'goalsPer90', label: 'Goles por 90′', minMinutes: 270 },
  { key: 'minutes', label: 'Minutos' },
  { key: 'played', label: 'Partidos jugados' },
  { key: 'starts', label: 'Veces titular' },
  { key: 'cards', label: 'Tarjetas' },
] as const;

const NO_MATCHES = new Map();
const singular: Record<Position, string> = { portero: 'Portero', defensa: 'Defensa', medio: 'Centrocampista', delantero: 'Delantero' };
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const plural = (count: number, one: string, many: string) => `${count.toLocaleString('es-ES')} ${count === 1 ? one : many}`;

/** Categoría y equipo elegidos en el desplegable, con solo los equipos que tienen jugadores. */
function useTeamFilter(players: PlayerRow[], all: TeamGroup[]) {
  const [category, setCategory] = useState('');
  const [team, setTeam] = useState('');
  const groups = useMemo(() => {
    const used = new Set(players.map(player => player.teamId));
    return all.map(group => ({ ...group, teams: group.teams.filter(item => used.has(item.id)) })).filter(group => group.teams.length);
  }, [players, all]);
  const picker = <TeamPicker groups={groups} next={NO_MATCHES} category={category} team={team}
    onCategory={id => { setCategory(id); setTeam(''); }}
    onTeam={id => { setTeam(id); setCategory(groups.find(group => group.teams.some(item => item.id === id))?.id ?? ''); }} />;
  const matches = (player: PlayerRow) => team ? player.teamId === team : !category || player.categoryId === category;
  return { groups, category, team, picker, matches };
}

/** Rankings del club: todas las estadísticas a la vista, con filtro por categoría o equipo. */
export function Leaderboards({ players, groups: all }: { players: PlayerRow[]; groups: TeamGroup[] }) {
  const { groups, picker, matches } = useTeamFilter(players, all);
  const [expanded, setExpanded] = useState(false);
  const colors = new Map(groups.map(group => [group.id, group.color]));
  if (!players.length) return <p className="empty">Los rankings aparecerán cuando se sincronicen las actas de los partidos.</p>;
  const eligible = players.filter(matches);
  return <>
    <div className={styles.rankingHead}><h2>Rankings</h2>{picker}</div>
    <div className={styles.boards} data-expanded={expanded || undefined}>{boards.map(board => {
      const min = 'minMinutes' in board ? board.minMinutes : 0;
      const value = (player: PlayerRow) => player.metrics[board.key];
      const rows = eligible.filter(player => value(player) > 0 && player.metrics.minutes >= min)
        .sort((a, b) => value(b) - value(a) || a.metrics.minutes - b.metrics.minutes).slice(0, expanded ? 10 : 5);
      return <section key={board.key} className={styles.board} aria-labelledby={`ranking-${board.key}`}>
        <h3 id={`ranking-${board.key}`}>{board.label}{min > 0 && <small>Mínimo {min} min</small>}</h3>
        {rows.length ? <ol>{rows.map((player, index) => <li key={player.id}>
          <Link href={playerUrl(player.id)} className={styles.leader} style={tint(colors.get(player.categoryId))}>
            <span className={styles.rank}>{index + 1}</span>
            <span className={styles.who}><strong>{player.name}</strong><small>{player.teamName}</small></span>
            <b className={styles.value}>{value(player).toLocaleString('es-ES')}</b>
            <span className={styles.meter} aria-hidden><span style={{ width: `${(value(player) / value(rows[0])) * 100}%` }} /></span>
          </Link>
        </li>)}</ol> : <p className={styles.none}>Sin datos para esta selección.</p>}
      </section>;
    })}</div>
    <div className={styles.foot}>
      <button type="button" className={styles.more} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Ver menos' : 'Ver los 10 primeros'}<ChevronDown size={16} aria-hidden />
      </button>
      <p>Calculado con las actas oficiales de la federación. Los minutos son aproximados.</p>
    </div>
  </>;
}

function PositionPicker({ value, counts, onChange }: { value: Position | ''; counts: Map<Position | '', number>; onChange: (value: Position | '') => void }) {
  const options: { id: Position | ''; label: string }[] = [{ id: '', label: 'Todos los puestos' }, ...positionGroups];
  return <FilterMenu name="Puesto" className={`${option.picker} ${styles.alignEnd}`} color={value ? 'var(--red)' : undefined} icon={<Users size={18} aria-hidden />}
    label={value ? options.find(item => item.id === value)!.label : <Short long="Todos los puestos" short="Puesto" />}>
    {options.map(({ id, label }) => <button key={id} type="button" className={option.option} aria-pressed={value === id} onClick={() => onChange(id)}>
      <span className={option.text}><strong>{label}</strong><small>{plural(counts.get(id) ?? 0, 'jugador', 'jugadores')}</small></span>
      {value === id && <Check size={18} aria-hidden />}
    </button>)}
  </FilterMenu>;
}

function PlayerList({ title, players, scorers, showPosition }: { title: string; players: PlayerRow[]; scorers: boolean; showPosition?: boolean }) {
  return <div className={styles.line}>
    <div className={styles.lineHead}><h4>{title} <span>{players.length}</span></h4><span aria-hidden>PJ</span><span aria-hidden>Min</span><span aria-hidden>Gol</span></div>
    <ul>{players.map(player => <li key={player.id}><Link href={playerUrl(player.id)} className={styles.player}>
      <span className={styles.number}>{player.number !== undefined ? <><span className="sr-only">Dorsal </span>{player.number}</> : '–'}</span>
      <span className={styles.name}>{player.name}{showPosition && player.position && <small>{singular[player.position]}</small>}</span>
      <span className={styles.stat}>{player.metrics.played}<span className="sr-only"> partidos,</span></span>
      <span className={styles.stat}>{player.metrics.minutes}<span className="sr-only"> minutos,</span></span>
      <span className={styles.stat} data-zero={!player.metrics.goals || undefined}>{scorers ? player.metrics.goals : '–'}<span className="sr-only"> goles</span></span>
    </Link></li>)}</ul>
  </div>;
}

/** Todos los jugadores del club: un bloque plegable por equipo y, dentro, la plantilla por puestos. */
export function PlayerDirectory({ players, groups: all }: { players: PlayerRow[]; groups: TeamGroup[] }) {
  const { groups, category, team, picker, matches } = useTeamFilter(players, all);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<Position | ''>('');
  const needle = normalize(useDeferredValue(query).trim());
  // Sin filtros se abre solo el primer equipo; al filtrar, todos los que coinciden. Lo que se pliega a mano vale para ese filtro.
  const filterKey = [category, team, position, needle].join('|');
  const [manual, setManual] = useState<{ key: string; toggled: string[] }>({ key: filterKey, toggled: [] });
  const toggled = manual.key === filterKey ? manual.toggled : [];
  const toggle = (id: string) => setManual({ key: filterKey, toggled: toggled.includes(id) ? toggled.filter(item => item !== id) : [...toggled, id] });

  if (!players.length) return <p className="empty">Los jugadores aparecerán cuando se sincronicen las actas de los partidos.</p>;
  const found = players.filter(player => matches(player) && (!needle || normalize(`${player.name} ${player.teamName}`).includes(needle)));
  const counts = new Map<Position | '', number>([['', found.length]]);
  for (const player of found) if (player.position) counts.set(player.position, (counts.get(player.position) ?? 0) + 1);
  const filtered = found.filter(player => !position || player.position === position).sort(bySquadNumber);
  const filtering = Boolean(category || team || position || needle);
  // En fútbol 8 y algunas ligas la federación no publica goleadores: ahí un 0 engañaría.
  const withScorers = new Set(players.filter(player => player.metrics.goals > 0).map(player => player.teamId));
  const teams = groups.flatMap(group => group.teams.map(item => ({ ...item, color: group.color, players: filtered.filter(player => player.teamId === item.id) })))
    .filter(item => item.players.length);

  return <>
    <div className={styles.bar}>
      <label className={`search ${styles.search}`}><Search size={18} aria-hidden /><span className="sr-only">Buscar jugador o equipo</span>
        <input type="search" placeholder="Buscar jugador o equipo…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {picker}
      <PositionPicker value={position} counts={counts} onChange={setPosition} />
    </div>
    <p className={styles.count} role="status">{plural(filtered.length, 'jugador', 'jugadores')} en {plural(teams.length, 'equipo', 'equipos')}</p>
    <div className={styles.teams}>{teams.map((item, index) => {
      const open = (filtering || index === 0) !== toggled.includes(item.id);
      const goals = item.players.reduce((sum, player) => sum + player.metrics.goals, 0);
      return <section key={item.id} className={styles.team} style={tint(item.color)}>
        <h3><button type="button" className={styles.teamHead} aria-expanded={open} aria-controls={`plantilla-${item.id}`} onClick={() => toggle(item.id)}>
          <span className={styles.teamName}><strong>{item.name}</strong><small>{item.sub}</small></span>
          <span className={styles.teamStat}><b>{item.players.length}</b> {item.players.length === 1 ? 'jugador' : 'jugadores'}</span>
          {withScorers.has(item.id) && <span className={`${styles.teamStat} ${styles.teamGoals}`}><b>{goals}</b> {goals === 1 ? 'gol' : 'goles'}</span>}
          <ChevronDown size={20} aria-hidden />
        </button></h3>
        <div id={`plantilla-${item.id}`} hidden={!open}>{open && (needle
          // Al buscar suelen salir pocos: una sola lista, con el puesto junto al nombre.
          ? <div className={styles.flat}><PlayerList title="Jugadores" players={item.players} scorers={withScorers.has(item.id)} showPosition /></div>
          : <div className={position ? styles.flat : styles.lines}>{positionGroups.map(group => ({ ...group, players: item.players.filter(player => player.position === group.id) }))
            .filter(group => group.players.length).map(group => <PlayerList key={group.id} title={group.label} players={group.players} scorers={withScorers.has(item.id)} />)}</div>)}
        </div>
      </section>;
    })}</div>
    {filtered.length
      ? <p className="note">Los puestos son orientativos: las actas no los recogen y se deducen sobre todo del dorsal. Un guion en goles indica que no hay goleadores publicados para ese equipo.</p>
      : <p className="empty">No hay jugadores que coincidan. Prueba con otro nombre o cambia los filtros.</p>}
  </>;
}
