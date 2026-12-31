'use client';

import Image from 'next/image';
import Link from 'next/link';
import { dateLabel } from '../lib/dates';
import { matchUrl } from '../lib/match-detail';
import type { Match } from '../lib/models';
import { formLabel, formShort, resultFor } from '../lib/stats';
import { Countdown } from './live';
import { Crest } from './players';
import styles from './fixtures-hero.module.css';

/** Tarjeta del hero: el próximo partido con su cuenta atrás o el último resultado con la racha. Sigue a los filtros de la página. */
function Highlight({ match, teamName, results, recent }: { match: Match; teamName: string; results: boolean; recent: Match[] }) {
  const side = (name: string, own: boolean) => <span className={styles.side}><Crest name={name} club={own} size={54} /><span>{name}</span></span>;
  return <Link key={match.id} href={matchUrl(match)} className={styles.card}>
    <span className={styles.cardHead}><b>{results ? 'Último resultado' : 'Próximo partido'}</b><span>{teamName}</span></span>
    <span className={styles.versus}>
      {side(match.home, match.clubSide === 'home')}
      <span className={styles.center}>
        <strong>{match.score ? `${match.score.home} - ${match.score.away}` : match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'VS'}</strong>
        {match.date && <small>{dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short' })}</small>}
      </span>
      {side(match.away, match.clubSide === 'away')}
    </span>
    <span className={styles.foot}>
      {results
        ? <><span>Últimos {recent.length}</span><span className={styles.form}>{recent.map(item => {
          const result = resultFor(item)!;
          return <i key={item.id} data-result={result} title={formLabel[result]}>{formShort[result]}</i>;
        })}</span></>
        : match.date && !match.timeTbd ? <Countdown date={match.date} /> : <span>Hora por confirmar</span>}
    </span>
  </Link>;
}

/** Cabecera de Partidos: título, foto de Ibarreta, partido destacado y las pestañas. */
export function FixturesHero({ title, description, photo, results, match, teamName, recent, children }: {
  title: string; description: string; photo: string | null; results: boolean; match?: Match; teamName: string; recent: Match[]; children: React.ReactNode;
}) {
  return <div className={`page-intro ${styles.hero}`}>
    {photo && <div className={styles.media} aria-hidden><Image src={photo} alt="" fill priority sizes="(min-width: 900px) 65vw, 100vw" /></div>}
    <div className={styles.copy}><h1>{title}</h1><p>{description}</p></div>
    {match && <Highlight match={match} teamName={teamName} results={results} recent={recent} />}
    <div className={styles.tabs} aria-label="Tipo de partido" role="group">{children}</div>
  </div>;
}
