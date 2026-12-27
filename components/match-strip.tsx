'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarClock } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import { matchUrl } from '../lib/match-detail';
import type { Match } from '../lib/models';
import { formLabel, resultFor } from '../lib/stats';
import { Crest } from './players';
import styles from './match-strip.module.css';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/**
 * Tira con todas las jornadas del equipo, arriba de la ficha del partido: anterior y siguiente a
 * mano, cada jornada con su resultado o su fecha, y un atajo al próximo partido por jugar.
 * Al abrirla se centra sola en el partido que se está viendo.
 */
export function MatchStrip({ matches, currentId, upcomingId }: { matches: Match[]; currentId: string; upcomingId?: string }) {
  const rail = useRef<HTMLOListElement>(null);
  const index = matches.findIndex(match => match.id === currentId);
  const prev = index > 0 ? matches[index - 1] : undefined;
  const next = index >= 0 && index < matches.length - 1 ? matches[index + 1] : undefined;
  const upcoming = upcomingId && upcomingId !== currentId ? matches.find(match => match.id === upcomingId) : undefined;

  useEffect(() => {
    const list = rail.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !item) return;
    list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: 'instant' });
  }, [currentId]);

  if (matches.length < 2) return null;
  return <nav className={styles.strip} aria-label="Partidos del equipo">
    <div className={styles.bar}>
      {prev ? <Link href={matchUrl(prev)} className={styles.step} aria-label={`Partido anterior: jornada ${prev.round}, ${rivalOf(prev)}`}><ArrowLeft size={18} aria-hidden /></Link>
        : <span className={styles.step} aria-hidden><ArrowLeft size={18} /></span>}
      <ol ref={rail} className={styles.rail}>
        {matches.map(match => {
          const result = resultFor(match);
          const current = match.id === currentId;
          const label = match.score ? `${match.score.home}-${match.score.away}`
            : match.date ? dateLabel(match.date, { day: 'numeric', month: 'short' }) : 'Sin fecha';
          return <li key={match.id}>
            <Link href={matchUrl(match)} aria-current={current ? 'page' : undefined}
              className={`${styles.item} ${result ? styles[`r${result}`] : styles.pending} ${match.id === upcomingId ? styles.upcoming : ''}`}
              title={`J${match.round} · ${match.home} – ${match.away}${result ? ` · ${formLabel[result]}` : ''}`}>
              <small>J{match.round}</small>
              <Crest name={rivalOf(match)} size={22} />
              <b>{label}</b>
            </Link>
          </li>;
        })}
      </ol>
      {next ? <Link href={matchUrl(next)} className={styles.step} aria-label={`Partido siguiente: jornada ${next.round}, ${rivalOf(next)}`}><ArrowRight size={18} aria-hidden /></Link>
        : <span className={styles.step} aria-hidden><ArrowRight size={18} /></span>}
    </div>
    {upcoming && <Link href={matchUrl(upcoming)} className={styles.jump}>
      <CalendarClock size={15} aria-hidden />
      <span>Ir al próximo partido · J{upcoming.round} {upcoming.clubSide === 'home' ? 'vs' : 'en'} {rivalOf(upcoming)}</span>
      <ArrowRight size={14} aria-hidden />
    </Link>}
  </nav>;
}
