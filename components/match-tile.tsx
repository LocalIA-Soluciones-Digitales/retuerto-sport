import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { addDays, dayKey, keyLabel, weekLabel, weekStart } from '../lib/calendar-dates';
import { dateLabel } from '../lib/dates';
import { categoryColor } from '../lib/insights';
import type { Category, Match, Team } from '../lib/models';
import { byDate } from '../lib/schedule';
import { formLabel, resultFor } from '../lib/stats';
import { Crest } from './players';
import styles from './match-tile.module.css';

/** Tarjeta de partido: equipo y categoría arriba, los dos rivales con escudo y marcador, y campo abajo. */
export function MatchTile({ match, team, category }: { match: Match; team?: Team; category?: string }) {
  const result = resultFor(match);
  const time = match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Hora por fijar';
  const side = (name: string, own: boolean, goals?: number) =>
    <div className={own ? `${styles.side} ${styles.own}` : styles.side}>
      <Crest name={name} club={own} size={34} />
      <span className={styles.name}>{name}</span>
      {goals !== undefined && <b className={styles.goals}>{goals}</b>}
    </div>;
  return <article data-reveal className={styles.tile} style={team ? { '--cat': categoryColor[team.categoryId] } as React.CSSProperties : undefined}>
    <header className={styles.head}>
      {team ? <Link href={`/equipos/${team.id}`} className={styles.team}><small>{category}</small><strong>{team.name}</strong></Link> : <span />}
      <span className={styles.when}>{match.status === 'finished' || match.status === 'pending' ? `Jornada ${match.round}` : time}</span>
    </header>
    <div className={styles.sides}>
      {side(match.home, match.clubSide === 'home', match.score?.home)}
      {side(match.away, match.clubSide === 'away', match.score?.away)}
    </div>
    <footer className={styles.foot}>
      <span className={styles.venue}><MapPin size={13} aria-hidden />{match.venue || 'Campo por confirmar'}</span>
      {result
        ? <span className={`${styles.badge} ${styles[`r${result}`]}`}>{formLabel[result]}</span>
        : match.status === 'postponed'
          ? <span className={`${styles.badge} ${styles.postponed}`}>Aplazado</span>
          : match.status === 'pending' && match.date
            ? <span className={`${styles.badge} ${styles.postponed}`} title="La federación todavía no ha publicado el resultado">Sin resultado</span>
            : <span className={match.clubSide === 'home' ? `${styles.badge} ${styles.home}` : styles.badge}>{match.clubSide === 'home' ? 'En casa' : 'Fuera'}</span>}
    </footer>
  </article>;
}

/** Partidos agrupados por semana y, dentro de cada semana, por día. */
export function MatchWeeks({ matches, teams, categories, today, newestFirst = false, headings = true }: {
  matches: Match[]; teams: Team[]; categories: Category[]; today?: string; newestFirst?: boolean; headings?: boolean;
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
  const thisWeek = today ? weekStart(today) : null;
  const weekName = (start: string) => {
    if (start === 'sin-fecha') return 'Fecha por confirmar';
    if (start === thisWeek) return 'Esta semana';
    if (thisWeek && start === addDays(thisWeek, 7)) return 'Próxima semana';
    if (thisWeek && start === addDays(thisWeek, -7)) return 'Semana pasada';
    return `Semana ${weekLabel(start)}`;
  };
  const categoryName = (team?: Team) => team && categories.find(item => item.id === team.categoryId)?.name;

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
        {[...days].sort(([a], [b]) => order(a, b)).map(([day, dayMatches]) => <div key={day} className={styles.day}>
          <h3 className={styles.dayTitle}>{day === 'sin-fecha' ? 'Sin fecha' : keyLabel(day, { weekday: 'long', day: 'numeric', month: 'long' })}<span>{dayMatches.length}</span></h3>
          <div className={styles.grid}>
            {dayMatches.sort(byDate).map(match => {
              const team = teams.find(item => item.id === match.teamId);
              return <MatchTile key={match.id} match={match} team={team} category={categoryName(team)} />;
            })}
          </div>
        </div>)}
      </section>;
    })}
  </div>;
}
