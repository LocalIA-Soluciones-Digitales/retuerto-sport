'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { playerUrl, type PlayerRow } from '../lib/players';

import styles from './leaders.module.css';

type Category = { id: string; name: string };

const boards = [
  { key: 'goals', label: 'Goles', unit: 'goles' },
  { key: 'minutes', label: 'Minutos', unit: 'min' },
  { key: 'played', label: 'Partidos', unit: 'PJ' },
  { key: 'starts', label: 'Titular', unit: 'tit.' },
  { key: 'goalsPer90', label: 'Goles/90', unit: 'por 90′', minMinutes: 270 },
  { key: 'cards', label: 'Tarjetas', unit: 'tarj.' },
] as const;

function Chips({ categories, value, onChange, label }: { categories: Category[]; value: string; onChange: (value: string) => void; label: string }) {
  return <div className={styles.categories}>
    <label className={styles.mobileFilter}><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)}><option value="">Todas</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
    <div className="chips" role="group" aria-label={label}>
    {[{ id: '', name: 'Todas' }, ...categories].map(category => <button key={category.id || 'all'} type="button" aria-pressed={value === category.id} onClick={() => onChange(category.id)}>{category.name}</button>)}
    </div>
  </div>;
}

function Dorsal({ number }: { number?: number }) {
  return <span className="dorsal dorsal-md">{number ?? '–'}</span>;
}

/** Rankings del club con filtro por categoría. */
export function Leaderboards({ players, categories }: { players: PlayerRow[]; categories: Category[] }) {
  const [category, setCategory] = useState('');
  const [board, setBoard] = useState<(typeof boards)[number]['key']>('goals');
  const active = boards.find(item => item.key === board)!;
  const rows = useMemo(() => players
    .filter(player => !category || player.categoryId === category)
    .filter(player => !('minMinutes' in active) || player.metrics.minutes >= active.minMinutes)
    .filter(player => player.metrics[board] > 0)
    .sort((a, b) => b.metrics[board] - a.metrics[board] || a.metrics.minutes - b.metrics.minutes)
    .slice(0, 10), [players, category, board, active]);
  const max = rows[0]?.metrics[board] ?? 1;
  const used = categories.filter(item => players.some(player => player.categoryId === item.id));
  if (!players.length) return <p className="empty">Los rankings aparecerán cuando se sincronicen las actas de los partidos.</p>;
  return <div className="leaderboards panel">
    <div className={styles.rankingFilters}>
    <Chips categories={used} value={category} onChange={setCategory} label="Categoría" />
    <label className={styles.mobileFilter}><span>Estadística</span><select value={board} onChange={event => { const selected = boards.find(item => item.key === event.target.value); if (selected) setBoard(selected.key); }}>{boards.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
    <div className={`tabs ${styles.boardTabs}`} role="tablist" aria-label="Ranking">
      {boards.map(item => <button key={item.key} type="button" role="tab" aria-selected={board === item.key} onClick={() => setBoard(item.key)}>{item.label}</button>)}
    </div>
    </div>
    {rows.length ? <ol className="ranking">{rows.map((player, index) => <li key={player.id}>
      <span className={index < 3 ? `rank rank-${index + 1}` : 'rank'}>{index + 1}</span>
      <Link href={playerUrl(player.id)} className="ranking-name"><strong>{player.name}</strong><small>{player.teamName}</small></Link>
      <span className="ranking-bar" aria-hidden><span style={{ width: `${(player.metrics[board] / max) * 100}%` }} /></span>
      <span className="ranking-value">{player.metrics[board].toLocaleString('es-ES')}<small> {active.unit}</small></span>
    </li>)}</ol> : <p className="empty">Nadie en esta categoría todavía.</p>}
    {'minMinutes' in active && <p className="note">Solo jugadores con al menos {active.minMinutes} minutos.</p>}
  </div>;
}

/** Buscador de todos los jugadores del club. */
export function PlayerDirectory({ players, categories, teams }: { players: PlayerRow[]; categories: Category[]; teams: { id: string; name: string; categoryId: string }[] }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const needle = normalize(query.trim());
  const filtered = players.filter(player => (!category || player.categoryId === category) && (!needle || normalize(`${player.name} ${player.teamName}`).includes(needle)));
  const used = categories.filter(item => players.some(player => player.categoryId === item.id));
  if (!players.length) return <p className="empty">Los jugadores aparecerán cuando se sincronicen las actas de los partidos.</p>;
  return <>
    <div className="directory-tools">
      <label className="search"><Search size={17} aria-hidden /><span className="sr-only">Buscar jugador</span>
        <input type="search" placeholder="Buscar jugador o equipo…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <Chips categories={used} value={category} onChange={setCategory} label="Categoría" />
    </div>
    <p className="note">{filtered.length} jugadores</p>
    {teams.filter(team => filtered.some(player => player.teamId === team.id)).map(team => <section key={team.id} className="block-sm">
      <h2 className="category-title">{team.name}</h2>
      <div className="roster">{filtered.filter(player => player.teamId === team.id).map(player => <Link key={player.id} href={playerUrl(player.id)} className="player-card">
        <Dorsal number={player.number} />
        <span className="player-card-body"><strong>{player.name}</strong>
          <span className="player-card-stats"><span><b>{player.metrics.played}</b> PJ</span><span><b>{player.metrics.minutes}</b> min</span><span><b>{player.metrics.goals}</b> goles</span></span>
        </span>
        <ArrowRight size={16} className="chevron" aria-hidden />
      </Link>)}</div>
    </section>)}
    {!filtered.length && <p className="empty">No hay jugadores que coincidan con la búsqueda.</p>}
  </>;
}
