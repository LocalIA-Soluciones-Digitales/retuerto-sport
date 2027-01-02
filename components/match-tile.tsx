import Link from 'next/link';
import { House, MapPin } from 'lucide-react';
import { addDays, dayKey, keyLabel, weekLabel, weekStart } from '../lib/calendar-dates';
import { dateLabel } from '../lib/dates';
import type { Category, Match, Team } from '../lib/models';
import { byDate, isPlaying } from '../lib/schedule';
import { formLabel, resultFor } from '../lib/stats';
import { compareTeams } from '../lib/team-order';
import { matchUrl } from '../lib/match-detail';
import { Crest } from './players';
import styles from './match-tile.module.css';

const hourOf = (match: Match) => match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : null;

/** Lo que va en el centro de la fila: marcador, hora o el motivo por el que no hay ninguno. */
function Center({ match, now }: { match: Match; now: number }) {
  const result = resultFor(match);
  const hour = hourOf(match);
  const playedAt = hour && <small className={styles.playedAt}>{hour}</small>;
  if (match.score && result) return <><span className={`${styles.score} ${styles[`r${result}`]}`} title={formLabel[result]}>
    {match.score.home}<i>-</i>{match.score.away}
  </span>{playedAt}</>;
  if (match.status === 'postponed') return <span className={styles.flag}>Aplazado</span>;
  if (match.status === 'pending' && match.date) return <><span className={styles.flag} title="La federación todavía no ha publicado el resultado">Sin resultado</span>{playedAt}</>;
  if (isPlaying(match, now)) return <><span className={styles.live}>En juego</span>{playedAt}</>;
  if (!hour) return <span className={styles.tbd}>Hora por<br />confirmar</span>;
  return <span className={styles.time}>{hour}</span>;
}

/** Una fila de partido: equipo y jornada, local, marcador u hora, visitante y campo. */
export function MatchRow({ match, team, now }: { match: Match; team?: Team; now: number }) {
  const side = (name: string, own: boolean, home: boolean) =>
    <span className={[styles.side, home ? styles.homeSide : '', own ? styles.own : ''].join(' ')}>
      <Crest name={name} club={own} size={30} />
      <span className={styles.name}>{name}</span>
    </span>;
  const hour = hourOf(match);
  return <li className={styles.row} data-side={match.clubSide}>
    <span className={styles.team}>
      {team ? <Link href={`/equipos/${team.id}`}>{team.name}</Link> : <span>Retuerto</span>}
      <small>Jornada {match.round}</small>
    </span>
    {side(match.home, match.clubSide === 'home', true)}
    <Link href={matchUrl(match)} className={styles.center} aria-label={`Ficha del partido ${match.home} - ${match.away}${hour ? `, ${hour}` : ''}`}><Center match={match} now={now} /></Link>
    {side(match.away, match.clubSide === 'away', false)}
    <span className={styles.where}>
      <span className={styles.locationBadge}>
        {match.clubSide === 'home' ? <><House size={13} aria-hidden />En casa</> : <><MapPin size={13} aria-hidden />Fuera</>}
      </span>
      <span className={styles.venueName}>{match.venue || 'Campo por confirmar'}</span>
    </span>
  </li>;
}

/** Partidos agrupados por semana y, dentro de cada semana, por día: una barra por día y una fila por partido. */
export function MatchWeeks({ matches, teams, categories, today, now, newestFirst = false, headings = true }: {
  matches: Match[]; teams: Team[]; categories: Category[]; today?: string; now: number; newestFirst?: boolean; headings?: boolean;
}) {
  if (!matches.length) return <p className="empty">No hay partidos para esta selección.</p>;
  const weeks = new Map<string, Map<string, Match[]>>();
  for (const match of matches) {
    const day = match.date ? dayKey(match.date) : 'sin-fecha';
    const week = match.date ? weekStart(day) : 'sin-fecha';
    if (!weeks.has(week)) weeks.set(week, new Map());
    const days = weeks.get(week)!;
    days.set(day, [...(days.get(day) ?? []), match]);
  }
  const order = (a: string, b: string) => newestFirst ? b.localeCompare(a) : a.localeCompare(b);
  // Dentro de cada día, del equipo más mayor al más pequeño; a igualdad de equipo, por hora.
  const byTeam = compareTeams(categories);
  const teamOf = new Map(teams.map(team => [team.id, team]));
  const byAge = (a: Match, b: Match) => {
    const [ta, tb] = [teamOf.get(a.teamId), teamOf.get(b.teamId)];
    return (ta && tb ? byTeam(ta, tb) : Number(!ta) - Number(!tb)) || byDate(a, b);
  };
  const thisWeek = today ? weekStart(today) : null;
  const weekName = (start: string) => {
    if (start === 'sin-fecha') return 'Fecha por confirmar';
    if (start === thisWeek) return 'Esta semana';
    if (thisWeek && start === addDays(thisWeek, 7)) return 'Próxima semana';
    if (thisWeek && start === addDays(thisWeek, -7)) return 'Semana pasada';
    return `Semana ${weekLabel(start)}`;
  };

  return <div className={styles.weeks}>
    {[...weeks].sort(([a], [b]) => order(a, b)).map(([week, days]) => {
      const list = [...days.values()].flat();
      const home = list.filter(match => match.clubSide === 'home').length;
      return <section key={week} className={styles.week} aria-label={weekName(week)}>
        {headings && <header className={styles.weekHead}>
          <h2>{weekName(week)}</h2>
          {week !== 'sin-fecha' && !weekName(week).startsWith('Semana ') && <p className={styles.weekRange}>{weekLabel(week)}</p>}
          <p className={styles.weekMeta}><b>{list.length}</b> {list.length === 1 ? 'partido' : 'partidos'} · <b>{home}</b> en casa</p>
        </header>}
        {[...days].sort(([a], [b]) => order(a, b)).map(([day, dayMatches]) => <div key={day} className={styles.day} data-reveal>
          <h3 className={styles.dayBar}>
            {day === 'sin-fecha'
              ? <span>Sin fecha</span>
              : <span>{keyLabel(day, { weekday: 'long' })} <b>{keyLabel(day, { day: 'numeric' })}</b> {keyLabel(day, { month: 'long' })}</span>}
            {day === today && <em>Hoy</em>}
            <small>{dayMatches.length} {dayMatches.length === 1 ? 'partido' : 'partidos'}</small>
          </h3>
          <ul className={styles.rows}>
            {dayMatches.sort(byAge).map(match => <MatchRow key={match.id} match={match} team={teams.find(item => item.id === match.teamId)} now={now} />)}
          </ul>
        </div>)}
      </section>;
    })}
  </div>;
}
