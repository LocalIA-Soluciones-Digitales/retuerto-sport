'use client';

import Link from 'next/link';
import { setNavigationQuery, useNavigationQuery } from './navigation-query';
import { roundMatchUrl } from '../lib/navigation-links';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LeagueResult } from '../lib/models';
import { dateLabel } from '../lib/dates';
import { Crest } from './players';
import styles from './league-rounds.module.css';

/** Jornadas completas del grupo: todos los partidos de cada jornada, también los que no juega el Retuerto. */
export function LeagueRounds({ results, caption, matchLinks, expectedMatches }: { results: LeagueResult[]; caption: string; matchLinks: Record<string, string>; expectedMatches?: number }) {
  const rounds = [...new Set(results.map(result => result.round))].sort((a, b) => a - b);
  // Jornada que se muestra al entrar: la última con una tanda sustancial de resultados, no una
  // jornada posterior con un único partido adelantado (que se vería casi vacía).
  const played = new Map(rounds.map(round => [round, results.filter(result => result.round === round && result.score).length]));
  const threshold = Math.max(1, Math.ceil(Math.max(0, ...played.values()) / 2));
  const lastPlayed = [...rounds].reverse().find(round => (played.get(round) ?? 0) >= threshold)
    ?? [...rounds].reverse().find(round => (played.get(round) ?? 0) > 0) ?? rounds[0] ?? 0;
  const requested = Number(useNavigationQuery('jornada'));
  const round = rounds.includes(requested) ? requested : lastPlayed;
  const setRound = (value: number) => setNavigationQuery('jornada', String(value));
  if (!rounds.length) return <p className="empty">Todavía no se han sincronizado las jornadas de este grupo.</p>;
  const index = rounds.indexOf(round);
  const matches = results.filter(result => result.round === round);
  const expected = expectedMatches ?? Math.max(0, ...rounds.map(item => results.filter(row => row.round === item).length));
  const incomplete = expected > matches.length;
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
    <div className={styles.fixtures} role="region" aria-label={`${caption} · Jornada ${round}`} aria-live="polite">
      <p className={styles.caption}>{caption}</p>
      <div className={styles.columnHeads} aria-hidden="true"><span>Local</span><span>Partido</span><span>Visitante</span></div>
      <ul className={styles.list} role="list">
        {matches.map(match => {
          const href = matchLinks[match.id];
          const time = match.date && match.timeTbd === false ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : null;
          const label = match.status === 'postponed' ? 'Aplazado' : match.status === 'pending' && match.date ? 'Sin resultado' : time ?? 'Por confirmar';
          const content = <>
            <div className={styles.home}><span className="sr-only">Local: </span><Side name={match.home} teamId={match.teamId} linked={Boolean(href)} /></div>
            <div className={styles.middle}>
              {match.score ? <strong className={styles.score}>{match.score.home}<span aria-hidden>–</span><span className="sr-only"> a </span>{match.score.away}</strong>
                : <span className={styles.pending}>{label}</span>}
              {(match.date || href || !match.score) && <span className={styles.meta}>
                {match.date ? <time dateTime={match.date} className={styles.date}>{dateLabel(match.date, { day: 'numeric', month: 'short' })}</time> : !match.score && <span className={styles.date}>Sin fecha</span>}
                {href && <ChevronRight className={styles.detailArrow} size={13} aria-hidden="true" />}
              </span>}
            </div>
            <div className={styles.away}><span className="sr-only">Visitante: </span><Side name={match.away} teamId={match.teamId} linked={Boolean(href)} /></div>
          </>;
          return <li key={match.id} className={styles.fixtureItem} data-ours={Boolean(match.teamId) || undefined}>
            {href ? <Link href={roundMatchUrl(href)} className={styles.fixture} aria-label={`Ver partido: ${match.home} – ${match.away}${match.score ? `, ${match.score.home} a ${match.score.away}` : ''}`}>{content}</Link>
              : <div className={styles.fixture}>{content}</div>}
          </li>;
        })}
      </ul>
      {incomplete && <p className={styles.coverage}>Jornada parcial. Se muestran los partidos disponibles; los demás se añadirán cuando se sincronicen los datos de la federación.</p>}
    </div>
  </div>;
}

function Side({ name, teamId, linked }: { name: string; teamId?: string; linked: boolean }) {
  const club = Boolean(teamId) && /retuerto/i.test(name);
  return <span className={styles.side} data-club={club || undefined}><Crest name={name} club={club} size={30} />{club && !linked ? <Link className={styles.name} href={`/equipos/${teamId}`}>{name}</Link> : <span className={styles.name}>{name}</span>}</span>;
}
