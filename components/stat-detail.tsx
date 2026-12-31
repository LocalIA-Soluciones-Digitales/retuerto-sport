'use client';

import { useId, useRef, type ReactNode } from 'react';
import { X, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Crest } from './players';
import { matchUrl } from '../lib/match-detail';
import { dateLabel } from '../lib/dates';
import type { Match } from '../lib/models';
import styles from './stat-detail.module.css';

export function StatDetail({ label, title, summary, trigger, children, className }: { label: string; title: string; summary?: string; trigger: ReactNode; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  return <>
    <button type="button" className={className ?? styles.trigger} aria-label={label} aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>{trigger}</button>
    <dialog ref={ref} className={styles.sheet} aria-labelledby={id} onClick={e => { if (e.target === e.currentTarget) ref.current?.close(); }}>
      <div className={styles.content}>
        <header className={styles.header}>
          <div><h2 id={id}>{title}</h2>{summary && <p>{summary}</p>}</div>
          <button type="button" className={styles.close} aria-label="Cerrar detalle" onClick={() => ref.current?.close()}><X size={21}/></button>
        </header>
        <div className={styles.listBody}>{children}</div>
      </div>
    </dialog>
  </>;
}

export function MatchStatRow({ match, detail, context, fallback }: { match?: Match; detail: ReactNode; context?: string; fallback?: string }) {
  const rival = match ? match.clubSide === 'home' ? match.away : match.home : fallback ?? 'Partido sin ficha';
  const content = <>
    {match && <Crest name={rival} size={30}/>}
    <span className={styles.matchText}><strong>{rival}</strong><small>{[match ? `J${match.round}` : null, match?.date ? dateLabel(match.date,{day:'numeric',month:'short'}) : null, match ? match.clubSide === 'home' ? 'Casa' : 'Fuera' : null, context].filter(Boolean).join(' · ') || 'Fecha no disponible'}</small></span>
    <span className={styles.matchValue}>{detail}</span>
    {match && <ChevronRight size={16} aria-hidden/>}
  </>;
  return <li>{match ? <Link className={styles.matchRow} href={matchUrl(match)} onClick={e => e.currentTarget.closest('dialog')?.close()}>{content}</Link> : <div className={styles.matchRow}>{content}</div>}</li>;
}

export function StatRows({children}: {children: ReactNode}) { return <ul className={styles.rows}>{children}</ul>; }
