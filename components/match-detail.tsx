import Link from 'next/link';
import { ArrowDown, ArrowUp, CalendarDays, MapPin, Trophy } from 'lucide-react';
import { Crest } from './players';
import styles from './match-detail.module.css';
import { formation, isDetailed, matchNumbers, type TimelineEvent } from '../lib/match-detail';
import { dateLabel } from '../lib/dates';
import { playerUrl } from '../lib/players';
import { formLabel, resultFor } from '../lib/stats';
import type { LineupPlayer, Match, MatchLineup } from '../lib/models';

const minuteText = (minute: number | null | undefined) => minute === null || minute === undefined ? '' : `${minute}'`;

/** Balón de fútbol (lucide no trae uno). */
export function Ball({ size = 14 }: { size?: number }) {
  return <svg className={styles.ball} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="10.5" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
    <path d="M12 7.2l3.6 2.6-1.4 4.2H9.8L8.4 9.8z" fill="currentColor" />
    <path d="M12 7.2V2.5M15.6 9.8l4.4-1.4M14.2 14l2.8 3.8M9.8 14L7 17.8M8.4 9.8L4 8.4" stroke="currentColor" strokeWidth="1.4" fill="none" />
  </svg>;
}

function Card({ color }: { color: 'yellow' | 'second-yellow' | 'red' }) {
  if (color === 'second-yellow') return <span className={styles.cardPair} aria-hidden><i className={styles.cardYellow} /><i className={styles.cardRed} /></span>;
  return <i className={color === 'red' ? styles.cardRed : styles.cardYellow} aria-hidden />;
}

const cardLabel = { yellow: 'Tarjeta amarilla', 'second-yellow': 'Doble amarilla (expulsión)', red: 'Tarjeta roja' };
const goalLabel = { normal: 'Gol', penalty: 'Gol de penalti', own: 'Gol en propia puerta' };

/** Cabecera del partido: escudos, marcador grande y datos del encuentro. */
export function MatchHero({ match, teamName, teamId, competition, lineup }: { match: Match; teamName: string; teamId: string; competition?: string; lineup?: MatchLineup }) {
  const result = resultFor(match);
  const scorers = lineup ? lineup.players.flatMap(player => player.goals.map(goal => ({ player, goal }))).sort((a, b) => (a.goal.minute ?? 999) - (b.goal.minute ?? 999)) : [];
  const scorerList = scorers.length
    ? <ul className={styles.heroScorers} aria-label="Goles del Retuerto">{scorers.map(({ player, goal }, index) => <li key={index}>
      <Ball size={12} /> {player.short}{goal.type === 'penalty' ? ' (p)' : goal.type === 'own' ? ' (p.p.)' : ''} <b>{minuteText(goal.minute)}</b>
    </li>)}</ul>
    : null;
  const side = (name: string, own: boolean, label: string) => <div className={styles.heroSide}>
    <Crest name={name} club={own} size={64} />
    <strong>{name}</strong>
    <small>{label}</small>
    {own && scorerList}
  </div>;
  return <header className={styles.hero}>
    <div className={styles.heroMeta}>
      <Link href={`/equipos/${teamId}`} className={styles.heroTeam}>{teamName}</Link>
      <span><Trophy size={13} aria-hidden /> {competition ? `${competition} · ` : ''}Jornada {match.round}</span>
    </div>
    <div className={styles.heroMain}>
      {side(match.home, match.clubSide === 'home', 'Local')}
      <div className={styles.heroScore}>
        {match.score
          ? <><b>{match.score.home}</b><i aria-hidden>–</i><b>{match.score.away}</b></>
          : <span className={styles.heroVs}>VS</span>}
        <span className={`${styles.heroStatus} ${result ? styles[`r${result}`] : ''}`}>
          {result ? formLabel[result] : match.status === 'postponed' ? 'Aplazado' : match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Por jugar'}
        </span>
      </div>
      {side(match.away, match.clubSide === 'away', 'Visitante')}
    </div>
    <div className={styles.heroFoot}>
      <span><CalendarDays size={14} aria-hidden /> {match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Fecha por confirmar'}</span>
      {match.venue && <span><MapPin size={14} aria-hidden /> {match.venue}</span>}
    </div>
  </header>;
}

/** Marcas de un jugador: goles, tarjetas y cambio. */
function Marks({ player, compact = false }: { player: LineupPlayer; compact?: boolean }) {
  const goals = player.goals.filter(goal => goal.type !== 'own');
  const own = player.goals.filter(goal => goal.type === 'own');
  return <>
    {goals.length > 0 && <span className={`${styles.mark} ${styles.markGoal}`} title={goals.map(goal => `${goalLabel[goal.type]} ${minuteText(goal.minute)}`).join(', ')}>
      <Ball size={compact ? 16 : 18} />{goals.length > 1 && <small>×{goals.length}</small>}
    </span>}
    {own.length > 0 && <span className={`${styles.mark} ${styles.markOwn}`} title={`Gol en propia puerta ${own.map(goal => minuteText(goal.minute)).join(', ')}`}><Ball size={compact ? 13 : 15} /><small>pp</small></span>}
    {player.cards.length > 0 && <span className={`${styles.mark} ${styles.markCard}`} title={player.cards.map(card => `${cardLabel[card.color]} ${minuteText(card.minute)}`).join(', ')}>
      <Card color={player.cards.some(card => card.color === 'second-yellow') ? 'second-yellow' : player.cards.some(card => card.color === 'red') ? 'red' : 'yellow'} />
    </span>}
    {player.starter && player.out !== undefined && !player.cards.some(card => card.color !== 'yellow') && <span className={`${styles.mark} ${styles.markOut}`} title={`Sustituido ${minuteText(player.out)}`}>
      <ArrowDown size={11} strokeWidth={3} aria-hidden />{minuteText(player.out)}
    </span>}
  </>;
}

function PitchPlayer({ player, keeper = false }: { player: LineupPlayer; keeper?: boolean }) {
  return <li className={styles.spot}>
    <Link href={playerUrl(player.playerId)} className={styles.spotLink}>
      <span className={`${styles.shirt} ${keeper ? styles.keeper : ''}`}>{player.number ?? '–'}<Marks player={player} compact /></span>
      <span className={styles.spotName}>{player.short}</span>
    </Link>
  </li>;
}

/** Once inicial sobre el campo: portero abajo y líneas hacia el ataque. */
export function Pitch({ lineup }: { lineup: MatchLineup }) {
  const { keeper, lines, shape } = formation(lineup.players.filter(player => player.starter));
  return <figure className={styles.pitchWrap}>
    <div className={styles.pitch} role="group" aria-label={`Once inicial${shape ? `, disposición ${shape}` : ''}`}>
      <svg className={styles.lines} viewBox="0 0 68 100" preserveAspectRatio="none" aria-hidden>
        <rect x="1.5" y="1.5" width="65" height="97" />
        <line x1="1.5" y1="50" x2="66.5" y2="50" />
        <circle cx="34" cy="50" r="9" />
        <rect x="14" y="1.5" width="40" height="16" /><rect x="25" y="1.5" width="18" height="6" />
        <rect x="14" y="82.5" width="40" height="16" /><rect x="25" y="92.5" width="18" height="6" />
      </svg>
      <ol className={styles.rows}>
        {[...lines].reverse().map((line, index) => <li key={index}><ul className={styles.line}>{line.map(player => <PitchPlayer key={player.playerId} player={player} />)}</ul></li>)}
        {keeper && <li><ul className={styles.line}><PitchPlayer player={keeper} keeper /></ul></li>}
      </ol>
    </div>
    {shape && <figcaption>Disposición orientativa {shape} según dorsales: la federación no publica las posiciones.</figcaption>}
  </figure>;
}

/** Suplentes: quién entró, por quién y en qué minuto. */
export function Bench({ lineup }: { lineup: MatchLineup }) {
  const byId = new Map(lineup.players.map(player => [player.playerId, player]));
  const bench = lineup.players.filter(player => !player.starter).sort((a, b) => (a.in === undefined ? 1 : 0) - (b.in === undefined ? 1 : 0) || (a.in ?? 999) - (b.in ?? 999) || (a.number ?? 99) - (b.number ?? 99));
  if (!bench.length) return <p className={styles.empty}>Sin suplentes en el acta.</p>;
  const detailed = isDetailed(lineup);
  return <ul className={styles.bench}>{bench.map(player => {
    const sub = lineup.subs.find(item => item.inId === player.playerId);
    const out = sub ? byId.get(sub.outId) : undefined;
    return <li key={player.playerId} className={detailed && player.in === undefined ? styles.unused : undefined}>
      <span className={styles.benchNum}>{player.number ?? '–'}</span>
      <span className={styles.benchMain}>
        <Link href={playerUrl(player.playerId)}>{player.name}</Link>
        <small>{sub ? <><ArrowUp size={11} strokeWidth={3} className={styles.inIcon} aria-hidden /> {minuteText(sub.minute) || 'Entró'}{out ? ` por ${out.short}` : ''}</> : detailed ? 'No jugó' : 'Suplente'}</small>
      </span>
      <span className={styles.benchMarks}><Marks player={player} compact /></span>
    </li>;
  })}</ul>;
}

function EventIcon({ event }: { event: TimelineEvent }) {
  if (event.kind === 'goal') return <span className={`${styles.evIcon} ${event.type === 'own' ? styles.evOwn : styles.evGoal}`}><Ball size={16} /></span>;
  if (event.kind === 'card') return <span className={styles.evIcon}><Card color={event.color} /></span>;
  return <span className={`${styles.evIcon} ${styles.evSub}`}><ArrowUp size={12} strokeWidth={3} aria-hidden /><ArrowDown size={12} strokeWidth={3} aria-hidden /></span>;
}

function EventText({ event }: { event: TimelineEvent }) {
  if (event.kind === 'goal') return <><b>{event.type === 'own' ? 'Gol en propia puerta' : event.type === 'penalty' ? '¡Gol de penalti!' : '¡Gol!'}</b><span><Link href={playerUrl(event.player.playerId)}>{event.player.name}</Link></span></>;
  if (event.kind === 'card') return <><b>{cardLabel[event.color]}</b><span><Link href={playerUrl(event.player.playerId)}>{event.player.name}</Link></span></>;
  return <><b>Cambio</b><span className={styles.subLine}>
    <span className={styles.subIn}><ArrowUp size={11} strokeWidth={3} aria-hidden /> <Link href={playerUrl(event.player.playerId)}>{event.player.name}</Link></span>
    <span className={styles.subOut}><ArrowDown size={11} strokeWidth={3} aria-hidden /> {event.out.name}</span>
  </span></>;
}

/** Cronología: el partido minuto a minuto, con el Retuerto en su lado del campo. */
export function Timeline({ match, events, halfAt }: { match: Match; events: TimelineEvent[]; halfAt: number }) {
  if (!events.length) return <p className={styles.empty}>El acta no recoge goles, tarjetas ni cambios del Retuerto en este partido.</p>;
  const side = match.clubSide === 'home' ? styles.left : styles.right;
  const firstHalf = events.filter(event => event.minute !== null && event.minute <= halfAt);
  const rest = events.filter(event => !firstHalf.includes(event));
  const item = (event: TimelineEvent, index: number) => <li key={index} className={`${styles.event} ${side} ${styles[`ev_${event.kind}`]}`}>
    <span className={styles.evMinute}>{minuteText(event.minute) || '–'}</span>
    <EventIcon event={event} />
    <span className={styles.evText}><EventText event={event} /></span>
  </li>;
  return <ol className={styles.timeline}>
    <li className={styles.marker}><span>Inicio</span></li>
    {firstHalf.map(item)}
    <li className={styles.marker}><span>Descanso</span></li>
    {rest.map(item)}
    <li className={styles.marker}><span>Final{match.score ? ` · ${match.score.home}-${match.score.away}` : ''}</span></li>
  </ol>;
}

/** Cifras del partido en tarjetas. */
export function MatchFacts({ match, lineup }: { match: Match; lineup: MatchLineup }) {
  const n = matchNumbers(match, lineup);
  const detailed = isDetailed(lineup);
  const facts: { label: string; value: number | string; note?: string; tone?: 'good' | 'warn' | 'bad' }[] = [
    { label: 'Goles', value: n.scored, note: [n.penalties ? `${n.penalties} de penalti` : '', n.unassigned ? (n.unassigned === n.scored ? 'El acta no detalla goleadores' : `${n.unassigned} sin goleador en el acta`) : ''].filter(Boolean).join(' · ') || (n.scorers ? `${n.scorers} goleador${n.scorers > 1 ? 'es' : ''}` : undefined), tone: 'good' },
    { label: 'Goles desde el banquillo', value: n.benchGoals },
    { label: 'Amarillas', value: n.yellow, tone: n.yellow ? 'warn' : undefined },
    { label: 'Rojas', value: n.red, tone: n.red ? 'bad' : undefined },
    { label: 'Cambios', value: n.subs },
    detailed
      ? { label: 'Jugadores utilizados', value: `${n.used}/${n.called}`, note: `${n.starters} titulares` }
      : { label: 'Convocados', value: n.called, note: `${n.starters} titulares` },
  ];
  return <dl className={styles.facts}>{facts.map(fact => <div key={fact.label} className={fact.tone ? styles[fact.tone] : undefined}>
    <dt>{fact.label}</dt><dd>{fact.value}</dd>{fact.note && <small>{fact.note}</small>}
  </div>)}</dl>;
}

/** Leyenda de iconos para el campo y la cronología. */
export function Legend() {
  return <ul className={styles.legend} aria-label="Leyenda">
    <li><Ball size={13} /> Gol</li>
    <li><i className={styles.cardYellow} aria-hidden /> Amarilla</li>
    <li><i className={styles.cardRed} aria-hidden /> Roja</li>
    <li><ArrowUp size={12} strokeWidth={3} className={styles.inIcon} aria-hidden /> Entra</li>
    <li><ArrowDown size={12} strokeWidth={3} className={styles.outIcon} aria-hidden /> Sale</li>
  </ul>;
}
