'use client';

import Link from 'next/link';
import { useState } from 'react';
import { X } from 'lucide-react';

import { playerUrl, type PlayerRow } from '../lib/players';
import styles from './compare-profile.module.css';

const metrics: { key: string; label: string; format?: (value: number) => string; lowerIsBetter?: boolean }[] = [
  { key: 'played', label: 'Partidos jugados' },
  { key: 'starts', label: 'Titularidades' },
  { key: 'minutes', label: 'Minutos' },
  { key: 'minutesPerMatch', label: 'Minutos por partido' },
  { key: 'goals', label: 'Goles' },
  { key: 'goalsPer90', label: 'Goles cada 90 min', format: value => value.toLocaleString('es-ES', { maximumFractionDigits: 2 }) },
  { key: 'penaltyGoals', label: 'Goles de penalti' },
  { key: 'startRate', label: '% titular en convocatorias', format: value => `${Math.round(value * 100)} %` },
  { key: 'yellow', label: 'Amarillas', lowerIsBetter: true },
  { key: 'red', label: 'Rojas', lowerIsBetter: true },
];

const colors = ['var(--c1)', 'var(--c2)', 'var(--c3)'];

export function Compare({ players, teams, initial }: { players: PlayerRow[]; teams: { id: string; name: string }[]; initial: string[] }) {
  const [selected, setSelected] = useState<string[]>(() => initial.filter(id => players.some(player => player.id === id)).slice(0, 3));
  const [team, setTeam] = useState(() => players.find(player => player.id === selected[0])?.teamId ?? teams[0]?.id ?? '');
  const chosen = selected.map(id => players.find(player => player.id === id)!).filter(Boolean);
  const options = players.filter(player => player.teamId === team && !selected.includes(player.id));

  function update(next: string[]) {
    setSelected(next);
    const url = new URL(window.location.href);
    if (next.length) url.searchParams.set('j', next.join(',')); else url.searchParams.delete('j');
    window.history.replaceState(null, '', url);
  }

  if (!players.length) return <p className="empty">Todavía no hay jugadores con estadísticas para comparar.</p>;
  return <div className={styles.compare}>
    <div className={styles.picker}>
      <label>Equipo<select value={team} onChange={event => setTeam(event.target.value)}>{teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Añadir jugador<select value="" disabled={selected.length >= 3} onChange={event => event.target.value && update([...selected, event.target.value])}>
        <option value="">{selected.length >= 3 ? 'Máximo 3 jugadores' : 'Elige un jugador…'}</option>
        {options.map(player => <option key={player.id} value={player.id}>{player.number !== undefined ? `${player.number} · ` : ''}{player.name}</option>)}
      </select></label>
    </div>

    {chosen.length > 0 && <div className={styles.players} style={{ '--n': chosen.length } as React.CSSProperties}>{chosen.map((player, index) => <article key={player.id} className={styles.player} style={{ '--chip': colors[index] } as React.CSSProperties}>
      <div className={styles.playerTop}><span className={styles.dorsal}>{player.number ?? '–'}</span><button type="button" aria-label={`Quitar a ${player.name}`} onClick={() => update(selected.filter(id => id !== player.id))}><X size={17} /></button></div>
      <Link href={playerUrl(player.id)}>{player.name}</Link><small>{player.teamName}</small>
      <dl className={styles.primary}><div><dt>PJ</dt><dd>{player.metrics.played}</dd></div><div><dt>Goles</dt><dd>{player.metrics.goals}</dd></div></dl>
    </article>)}</div>}

    {chosen.length < 2
      ? <p className="empty">Elige al menos dos jugadores para compararlos. Puedes mezclar jugadores de distintos equipos.</p>
      : <div className={styles.metrics} style={{ '--n': chosen.length } as React.CSSProperties}>{metrics.map(metric => {
        const values = chosen.map(player => player.metrics[metric.key] ?? 0);
        const max = Math.max(...values, 0.0001);
        const best = metric.lowerIsBetter ? Math.min(...values) : Math.max(...values);
        return <div className={styles.metric} key={metric.key}>
          <span className={styles.metricLabel}>{metric.label}</span>
          {chosen.map((player, index) => <span key={player.id} className={styles.cell} data-best={values[index] === best && values.some(v => v !== best) || undefined}>
            <span className={styles.value}>{metric.format ? metric.format(values[index]) : values[index]}</span>
            <span className={styles.track}><span className={styles.fill} style={{ width: `${(values[index] / max) * 100}%`, background: colors[index] }} /></span>
          </span>)}
        </div>;
      })}</div>}
  </div>;
}
