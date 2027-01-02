import Link from 'next/link';
import { ArrowDown, ArrowUp, CalendarDays, Clock, MapPin, Trophy } from 'lucide-react';
import { Crest } from './players';
import styles from './match-detail.module.css';
import { formation, type Man, type Side, type TimelineEvent } from '../lib/match-detail';
import { dateLabel } from '../lib/dates';
import { formLabel, resultFor } from '../lib/stats';
import type { Match } from '../lib/models';

const minuteText = (minute: number | null | undefined) => minute === null || minute === undefined ? '' : `${minute}'`;
const cardLabel = { yellow: 'Tarjeta amarilla', 'second-yellow': 'Doble amarilla', red: 'Tarjeta roja' };
const goalLabel = { normal: 'Gol', penalty: 'Gol de penalti', own: 'Gol en propia puerta' };

/** Balón de fútbol clásico: proyección real de los pentágonos y costuras, nítida también a 13 px. */
export function Ball({ size = 14 }: { size?: number }) {
  return <svg className={styles.ball} width={size} height={size} viewBox="0 0 32 32" aria-hidden>
    <circle cx="16" cy="16" r="14.8" fill="#fff" />
    <path d="M16.0 10.9L16.0 6.1M20.9 14.4L25.5 12.9M19.0 20.1L21.8 24.0M13.0 20.1L10.2 24.0M11.1 14.4L6.5 12.9" stroke="#161415" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    <path d="M12.8 20.4L10.8 14.3L16.0 10.6L21.2 14.3L19.2 20.4zM19.2 1.9L21.2 4.6L16.0 6.3L10.8 4.6L12.8 1.9zM30.4 14.7L28.4 17.4L25.2 13.0L25.2 7.6L28.4 8.6zM21.7 29.3L18.5 28.2L21.7 23.8L26.9 22.1L26.9 25.5zM5.1 25.5L5.1 22.1L10.3 23.8L13.5 28.2L10.3 29.3zM3.6 8.6L6.8 7.6L6.8 13.0L3.6 17.4L1.6 14.7z" fill="#161415" stroke="#161415" strokeWidth=".6" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="14.8" fill="none" stroke="#161415" strokeWidth="1.6" />
  </svg>;
}

function CardIcon({ color }: { color: 'yellow' | 'second-yellow' | 'red' }) {
  if (color === 'second-yellow') return <span className={styles.cardPair} aria-hidden><i className={styles.cardYellow} /><i className={styles.cardRed} /></span>;
  return <i className={color === 'red' ? styles.cardRed : styles.cardYellow} aria-hidden />;
}

/** Cabecera: escudos, marcador grande, goleadores de cada lado y datos del encuentro. */
export function MatchHero({ match, teamName, teamId, competition, events }: { match: Match; teamName: string; teamId: string; competition?: string; events: TimelineEvent[] }) {
  const result = resultFor(match);
  const scorers = (side: 'home' | 'away') => {
    const goals = events.filter(event => event.kind === 'goal' && event.side === side);
    return <ul className={`${styles.heroScorers} ${side === 'home' ? styles.scorersHome : styles.scorersAway}`} aria-label={`Goles de ${side === 'home' ? match.home : match.away}`}>{goals.map((goal, index) => {
      const name = goal.who.split(' ').slice(0, goal.href ? 2 : 3).join(' ');
      const suffix = goal.goal === 'penalty' ? ' (p)' : goal.goal === 'own' ? ' (p.p.)' : '';
      return <li key={index}><Ball size={15} />{goal.href ? <Link href={goal.href} aria-label={`Ver ficha de ${goal.who}`}>{name}{suffix}</Link> : <span>{name}{suffix}</span>}<b>{minuteText(goal.minute)}</b></li>;
    })}</ul>;
  };
  const side = (name: string, own: boolean, label: string) => <div className={`${styles.heroSide} ${own ? styles.heroOwn : ''}`}>
    <Crest name={name} club={own} size={72} />
    <strong>{name}</strong>
    <small>{label}</small>
  </div>;
  return <header key={match.id} className={styles.hero} data-preview-motion={!match.score && (match.status === "scheduled" || match.status === "postponed") ? true : undefined}>
    <div className={styles.heroMeta}>
      <Link href={`/equipos/${teamId}`} className={styles.heroTeam}>{teamName}</Link>
      <span><Trophy size={13} aria-hidden /> {competition ? `${competition} · ` : ''}Jornada {match.round}</span>
    </div>
    <div className={styles.heroMain}>
      {side(match.home, match.clubSide === 'home', 'Local')}
      <div className={styles.heroScore}>
        {match.score
          ? <><b>{match.score.home}</b><i aria-hidden>-</i><b>{match.score.away}</b></>
          : <span className={styles.heroVs}>VS</span>}
        <span className={`${styles.heroStatus} ${result ? styles[`r${result}`] : ''}`}>
          {result ? `Final · ${formLabel[result]}` : match.status === 'postponed' ? 'Aplazado' : match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Por jugar'}
        </span>
      </div>
      {side(match.away, match.clubSide === 'away', 'Visitante')}
      {events.some(event => event.kind === 'goal') && <div className={styles.heroGoals}>{scorers('home')}{scorers('away')}</div>}
    </div>
    <div className={styles.heroFoot}>
      <span><CalendarDays size={14} aria-hidden /> {match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Fecha por confirmar'}</span>
      {match.score && match.date && !match.timeTbd && <span><Clock size={14} aria-hidden /> {dateLabel(match.date, { hour: '2-digit', minute: '2-digit' })}</span>}
      {match.venue && <span><MapPin size={14} aria-hidden /> {match.venue}</span>}
    </div>
  </header>;
}

/** Marcas de un jugador: goles arriba a la derecha, tarjeta a la izquierda, cambio abajo. */
function Marks({ man }: { man: Man }) {
  const goals = man.goals.filter(goal => goal.type !== 'own');
  const own = man.goals.filter(goal => goal.type === 'own');
  const sentOff = man.cards.some(card => card.color !== 'yellow');
  return <>
    {man.goals.length > 0 && <span className={`${styles.mark} ${styles.markGoal}`} title={man.goals.map(goal => `${goalLabel[goal.type]} ${minuteText(goal.minute)}`).join(', ')} aria-label={man.goals.map(goal => `${goalLabel[goal.type]} ${minuteText(goal.minute)}`).join(', ')}>
      <Ball size={19} />{(goals.length > 1 || goals.length > 0 && own.length > 0) && <small>{goals.length}</small>}
      {own.length > 0 && <small className={styles.ownLabel}>{own.length > 1 ? own.length + ' ' : ''}PP</small>}
    </span>}
    {man.cards.length > 0 && <span className={`${styles.mark} ${styles.markCard}`} title={man.cards.map(card => `${cardLabel[card.color]} ${minuteText(card.minute)}`).join(', ')}>
      <CardIcon color={man.cards.some(card => card.color === 'second-yellow') ? 'second-yellow' : sentOff ? 'red' : 'yellow'} />
    </span>}
  </>;
}

function Spot({ man, club, keeper }: { man: Man; club: boolean; keeper: boolean }) {
  const substituted = man.starter && man.out !== undefined && !man.cards.some(card => card.color !== 'yellow');
  const body = <>
    <span className={`${styles.shirt} ${club ? styles.shirtClub : styles.shirtRival} ${keeper ? styles.keeper : ''}`}>{man.number ?? '–'}<Marks man={man} /></span>
    {substituted && <span className={`${styles.mark} ${styles.markOut}`} title={`Sustituido ${minuteText(man.out)}`}><ArrowDown size={10} strokeWidth={3} aria-hidden />{minuteText(man.out)}</span>}
    {man.short && <span className={styles.spotName} title={man.name}>{man.short}</span>}
  </>;
  return <li className={styles.spot}>{man.href ? <Link href={man.href} className={styles.spotLink} title={man.name ? `Ver ficha de ${man.name}` : undefined}>{body}</Link> : <span className={styles.spotLink} aria-label={`Dorsal ${man.number ?? ''}`}>{body}</span>}</li>;
}

function Half({ side, where }: { side: Side; where: 'home' | 'away' }) {
  const { keeper, lines } = formation(side.men.filter(man => man.starter));
  if (!keeper) return <div className={`${styles.half} ${styles[where]} ${styles.halfEmpty}`}><p>Alineación de {side.name} pendiente del acta</p></div>;
  return <ol className={`${styles.half} ${styles[where]}`}>
    <li><ul className={styles.line}><Spot man={keeper} club={side.club} keeper /></ul></li>
    {lines.map((line, index) => <li key={index}><ul className={styles.line}>{line.map(man => <Spot key={man.key} man={man} club={side.club} keeper={false} />)}</ul></li>)}
  </ol>;
}

/** Los dos onces sobre el mismo campo: local a la izquierda (arriba en móvil), visitante enfrente. */
export function Pitch({ home, away }: { home: Side; away: Side }) {
  // El dibujo (4-4-2…) solo se escribe si los puestos son reales, no estimados.
  const plans = [home, away].map(side => formation(side.men.filter(man => man.starter)));
  const shape = (side: Side) => { const plan = plans[side === home ? 0 : 1]; return plan.known ? plan.shape : ''; };
  const estimated = plans.some(plan => plan.keeper && !plan.known);
  const head = (side: Side) => <div className={styles.pitchTeam}>
    <Crest name={side.name} club={side.club} size={26} />
    <div className={styles.pitchTeamText}><strong>{side.name}</strong>
    {shape(side) && <span>{shape(side)}</span>}</div>
  </div>;
  return <figure className={styles.pitchWrap}>
    <div className={styles.pitchHead}>{head(home)}{head(away)}</div>
    <div className={styles.pitch} role="group" aria-label="Alineaciones">
      <svg className={`${styles.lines} ${styles.linesWide}`} viewBox="0 0 105 68" preserveAspectRatio="none" aria-hidden>
        <rect x="1" y="1" width="103" height="66" /><line x1="52.5" y1="1" x2="52.5" y2="67" /><circle cx="52.5" cy="34" r="9.15" />
        <rect x="1" y="13.8" width="16.5" height="40.3" /><rect x="1" y="24.8" width="5.5" height="18.3" />
        <rect x="87.5" y="13.8" width="16.5" height="40.3" /><rect x="98.5" y="24.8" width="5.5" height="18.3" />
      </svg>
      <svg className={`${styles.lines} ${styles.linesTall}`} viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden>
        <rect x="1" y="1" width="66" height="103" /><line x1="1" y1="52.5" x2="67" y2="52.5" /><circle cx="34" cy="52.5" r="9.15" />
        <rect x="13.8" y="1" width="40.3" height="16.5" /><rect x="24.8" y="1" width="18.3" height="5.5" />
        <rect x="13.8" y="87.5" width="40.3" height="16.5" /><rect x="24.8" y="98.5" width="18.3" height="5.5" />
      </svg>
      <Half side={home} where="home" />
      <Half side={away} where="away" />
    </div>
    <figcaption>{estimated && 'Disposición orientativa: los puestos que no constan se estiman por el dorsal. '}Del rival solo se muestran los dorsales.</figcaption>
  </figure>;
}

export type BenchSub = { minute: number | null; inKey: string; outLabel?: string; outHref?: string };

/** Suplentes de un equipo: quién entró, cuándo y por quién. */
function BenchList({ side, subs }: { side: Side; subs: BenchSub[] }) {
  const bench = side.men.filter(man => !man.starter).sort((a, b) => (a.in === undefined ? 1 : 0) - (b.in === undefined ? 1 : 0) || (a.in ?? 999) - (b.in ?? 999) || (a.number ?? 99) - (b.number ?? 99));
  const detailed = subs.length > 0;
  return <div className={styles.benchCol}>
    <h3><Crest name={side.name} club={side.club} size={20} /> {side.name}</h3>
    {!bench.length ? <p className={styles.empty}>{side.men.length ? 'Sin suplentes.' : 'Pendiente del acta.'}</p> : <ul className={styles.bench}>{bench.map(man => {
      const sub = subs.find(item => item.inKey === man.key);
      return <li key={man.key} className={detailed && man.in === undefined ? styles.unused : undefined}>
        <span className={`${styles.benchNum} ${side.club ? styles.benchClub : ''}`}>{man.number ?? '–'}</span>
        <span className={styles.benchMain}>
          {man.href ? <Link href={man.href}>{man.name}</Link> : <span>{man.name ?? `Dorsal ${man.number ?? '–'}`}</span>}
          {sub ? <small><ArrowUp size={11} strokeWidth={3} className={styles.inIcon} aria-hidden />{minuteText(sub.minute) || 'Entró'}{sub.outLabel ? <> por {sub.outHref ? <Link href={sub.outHref}>{sub.outLabel}</Link> : sub.outLabel}</> : ''}</small> : <small>{detailed ? 'No jugó' : 'Suplente'}</small>}
        </span>
        <span className={styles.benchMarks}><Marks man={{ ...man, out: undefined }} /></span>
      </li>;
    })}</ul>}
  </div>;
}

export function Benches({ home, away, homeSubs, awaySubs }: { home: Side; away: Side; homeSubs: BenchSub[]; awaySubs: BenchSub[] }) {
  return <div className={styles.benches}><BenchList side={home} subs={homeSubs} /><BenchList side={away} subs={awaySubs} /></div>;
}

function EventBody({ event }: { event: TimelineEvent }) {
  const who = event.href ? <Link href={event.href}>{event.who}</Link> : <span>{event.who}</span>;
  if (event.kind === 'goal') return <><b className={styles.evGoalTitle}>{event.goal === 'penalty' ? 'Gol de penalti' : event.goal === 'own' ? 'Gol en propia puerta' : 'Gol'}</b>{who}</>;
  if (event.kind === 'card') return <><b>{cardLabel[event.card!]}</b>{who}</>;
  return <><b>Cambio</b><span className={styles.subIn}><ArrowUp size={11} strokeWidth={3} aria-hidden />{who}</span><span className={styles.subOut}><ArrowDown size={11} strokeWidth={3} aria-hidden />{event.outHref ? <Link href={event.outHref}>{event.outWho}</Link> : event.outWho}</span></>;
}

function EventIcon({ event }: { event: TimelineEvent }) {
  if (event.kind === 'goal') return <span className={`${styles.evIcon} ${event.goal === 'own' ? styles.evOwn : styles.evGoal}`}><Ball size={20} /></span>;
  if (event.kind === 'card') return <span className={styles.evIcon}><CardIcon color={event.card!} /></span>;
  return <span className={`${styles.evIcon} ${styles.evSub}`}><ArrowUp size={12} strokeWidth={3} aria-hidden /><ArrowDown size={12} strokeWidth={3} aria-hidden /></span>;
}

/** Cronología: local a la izquierda, visitante a la derecha, con el marcador tras cada gol. */
export function Timeline({ match, events, halfAt }: { match: Match; events: TimelineEvent[]; halfAt: number }) {
  if (!events.length) return <p className={styles.empty}>El acta no recoge goles, tarjetas ni cambios de este partido.</p>;
  const first = events.filter(event => event.minute !== null && event.minute <= halfAt);
  const second = events.filter(event => !first.includes(event));
  const scoreAt = (list: TimelineEvent[]) => [...list].reverse().find(event => event.score)?.score;
  const half = scoreAt(first) ?? (second.some(event => event.score) ? [0, 0] : undefined);
  const item = (event: TimelineEvent, index: number) => <li key={index} className={`${styles.event} ${styles[event.side]} ${event.kind === 'goal' ? styles.isGoal : ''}`}>
    <span className={styles.evMinute}>{minuteText(event.minute) || '–'}</span>
    <EventIcon event={event} />
    <span className={styles.evText}><small className={styles.evSide}>{event.side === 'home' ? 'Local' : 'Visitante'}</small><EventBody event={event} /></span>
    {event.score && <span className={styles.evScore}>{event.score[0]}-{event.score[1]}</span>}
  </li>;
  return <ol className={styles.timeline}>
    <li className={styles.marker}><span>Inicio</span></li>
    {first.map(item)}
    <li className={styles.marker}><span>Descanso{half ? ` · ${half[0]}-${half[1]}` : ''}</span></li>
    {second.map(item)}
    <li className={styles.marker}><span>Final{match.score ? ` · ${match.score.home}-${match.score.away}` : ''}</span></li>
  </ol>;
}

/** Comparativa local / visitante en barras enfrentadas. */
export function Compare({ rows }: { rows: { label: string; home: number; away: number; hide?: boolean }[] }) {
  return <ul className={styles.compare}>{rows.filter(row => !row.hide).map(row => {
    const total = row.home + row.away;
    const lead = row.home === row.away ? '' : row.home > row.away ? 'home' : 'away';
    return <li key={row.label}>
      <div className={styles.compareHead}><b className={lead === 'home' ? styles.lead : ''}>{row.home}</b><span>{row.label}</span><b className={lead === 'away' ? styles.lead : ''}>{row.away}</b></div>
      <div className={styles.compareBars}>
        <span><i style={{ width: `${total ? (row.home / total) * 100 : 0}%` }} className={lead === 'home' ? styles.lead : ''} /></span>
        <span><i style={{ width: `${total ? (row.away / total) * 100 : 0}%` }} className={lead === 'away' ? styles.lead : ''} /></span>
      </div>
    </li>;
  })}</ul>;
}

/** Leyenda de iconos. */
export function Legend() {
  return <ul className={styles.legend} aria-label="Leyenda">
    <li><Ball size={15} /> Gol</li>
    <li><span className={styles.ownLabel}>PP</span> Propia puerta</li>
    <li><i className={styles.cardYellow} aria-hidden /> Amarilla</li>
    <li><i className={styles.cardRed} aria-hidden /> Roja</li>
    <li><ArrowUp size={12} strokeWidth={3} className={styles.inIcon} aria-hidden /> Entra</li>
    <li><ArrowDown size={12} strokeWidth={3} className={styles.outIcon} aria-hidden /> Sale</li>
  </ul>;
}
