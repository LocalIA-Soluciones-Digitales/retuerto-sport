'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LeagueResult } from '../lib/models';
import { dateLabel } from '../lib/dates';
import { Crest } from './players';
import styles from './league-rounds.module.css';

/** Jornadas completas del grupo: todos los partidos de cada jornada, también los que no juega el Retuerto. */
export function LeagueRounds({ results, caption }: { results: LeagueResult[]; caption: string }) {
  const rounds = [...new Set(results.map(result => result.round))].sort((a, b) => a - b);
  // Jornada que se muestra al entrar: la última con una tanda sustancial de resultados, no una
  // jornada posterior con un único partido adelantado (que se vería casi vacía).
  const played = new Map(rounds.map(round => [round, results.filter(result => result.round === round && result.score).length]));
  const threshold = Math.max(1, Math.ceil(Math.max(0, ...played.values()) / 2));
  const lastPlayed = [...rounds].reverse().find(round => (played.get(round) ?? 0) >= threshold)
    ?? [...rounds].reverse().find(round => (played.get(round) ?? 0) > 0) ?? rounds.at(-1) ?? 0;
  const [round, setRound] = useState(lastPlayed);
  if (!rounds.length) return <p className="empty">Todavía no se han sincronizado las jornadas de este grupo.</p>;
  const index = rounds.indexOf(round);
  const matches = results.filter(result => result.round === round);
  const go = (step: number) => setRound(rounds[Math.min(rounds.length - 1, Math.max(0, index + step))]);

  return <div className={styles.wrap}>
    <div className={styles.picker}>
      <button type="button" className={styles.step} onClick={() => go(-1)} disabled={index <= 0} aria-label="Jornada anterior"><ChevronLeft size={18} /></button>
      <label className={styles.select}><span className="sr-only">Jornada</span>
        <select value={round} onChange={event => setRound(Number(event.target.value))}>
          {rounds.map(item => <option key={item} value={item}>Jornada {item}</option>)}
        </select>
      </label>
      <button type="button" className={styles.step} onClick={() => go(1)} disabled={index >= rounds.length - 1} aria-label="Jornada siguiente"><ChevronRight size={18} /></button>
    </div>
    <div className="table-wrap" tabIndex={0} role="region" aria-label={`${caption} · Jornada ${round}`} aria-live="polite">
      <table className={`compact ${styles.table}`}><caption>{caption} · Jornada {round}</caption>
        <thead><tr><th scope="col" className={styles.date}>Fecha</th><th scope="col" className={styles.home}>Local</th><th scope="col" className={styles.score}>Resultado</th><th scope="col">Visitante</th></tr></thead>
        <tbody>{matches.map(match => <tr key={match.id} className={match.teamId ? 'highlight' : undefined}>
          <td className={styles.date}>{match.date ? dateLabel(match.date, { day: 'numeric', month: 'short' }) : '–'}</td>
          <td className={styles.home}><Side name={match.home} teamId={match.teamId} /></td>
          <td className={styles.score}>{match.score ? <strong>{match.score.home} – {match.score.away}</strong> : <span className={styles.pending}>{match.status === 'postponed' ? 'Aplazado' : 'Pendiente'}</span>}</td>
          <td><Side name={match.away} teamId={match.teamId} /></td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>;
}

function Side({ name, teamId }: { name: string; teamId?: string }) {
  const club = Boolean(teamId) && /retuerto/i.test(name);
  return <span className={styles.side}><Crest name={name} club={club} size={22} />{club ? <Link href={`/equipos/${teamId}`}>{name}</Link> : <span>{name}</span>}</span>;
}
