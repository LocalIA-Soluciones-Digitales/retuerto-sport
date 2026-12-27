import Link from 'next/link';
import { CalendarDays, Clock3, MapPin } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import type { Match, Standing } from '../lib/models';
import { formLabel, goalsOf, resultFor } from '../lib/stats';
import { Crest } from './players';
import styles from './team-hub.module.css';

export interface SwitcherGroup { id: string; name: string; teams: { id: string; name: string }[] }

/** Fila de equipos (como las pestañas de un club): «Todos» y cada equipo, agrupados por categoría. */
export function TeamSwitcher({ groups, current }: { groups: SwitcherGroup[]; current?: string }) {
  return <nav className={styles.switcher} aria-label="Elegir equipo">
    <div className={styles.switcherTrack}>
      <Link href="/equipos" className={styles.chip} aria-current={current ? undefined : 'page'}>Todos</Link>
      {groups.map(group => <div key={group.id} className={styles.chipGroup} role="group" aria-label={group.name}>
        <span className={styles.chipLabel} aria-hidden>{group.name}</span>
        {group.teams.map(team => <Link key={team.id} href={`/equipos/${team.id}`} className={styles.chip}
          aria-current={team.id === current ? 'page' : undefined}>{team.name}</Link>)}
      </div>)}
    </div>
  </nav>;
}

const madridDay = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
/** Días de calendario (hora de Madrid) que faltan hasta el partido. */
function daysUntil(iso: string, now = new Date()) {
  return Math.round((Date.parse(madridDay(new Date(iso))) - Date.parse(madridDay(now))) / 86_400_000);
}
const countdown = (days: number) => days <= 0 ? 'Hoy' : days === 1 ? 'Mañana' : `Faltan ${days} días`;
const clubName = (match: Match) => match.clubSide === 'home' ? match.home : match.away;
const rivalName = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/** Tarjeta grande del próximo partido: escudos, cuenta atrás, día, campo y hora. */
export function NextMatchCard({ match, teamName, competition }: { match?: Match; teamName: string; competition: string }) {
  if (!match) return <article className={`${styles.card} ${styles.next}`}>
    <header className={styles.cardHead}><p className={styles.eyebrow}>Próximo partido</p></header>
    <div className={styles.nextEmpty}>
      <CalendarDays size={28} aria-hidden />
      <p><strong>Sin partido programado</strong>La federación suele publicar los horarios a mitad de semana.</p>
    </div>
  </article>;
  const days = match.date ? daysUntil(match.date) : null;
  return <article className={`${styles.card} ${styles.next}`} aria-label={`Próximo partido: ${match.home} contra ${match.away}`}>
    <header className={styles.cardHead}>
      <p className={styles.eyebrow}>{teamName} · Jornada {match.round}</p>
      {days !== null && <span className={styles.countdown}>{countdown(days)}</span>}
    </header>
    <div className={styles.versus}>
      <div className={styles.side}><Crest name={match.home} club={match.clubSide === 'home'} size={72} /><strong>{match.home}</strong><small>Local</small></div>
      <span className={styles.vs} aria-hidden>VS</span>
      <div className={styles.side}><Crest name={match.away} club={match.clubSide === 'away'} size={72} /><strong>{match.away}</strong><small>Visitante</small></div>
    </div>
    <footer className={styles.nextFoot}>
      <span><CalendarDays size={15} aria-hidden />{match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Fecha por confirmar'}</span>
      <span><MapPin size={15} aria-hidden />{match.venue || 'Campo por confirmar'}</span>
      <span className={styles.hour}><Clock3 size={15} aria-hidden />{match.date && !match.timeTbd ? `${dateLabel(match.date, { hour: '2-digit', minute: '2-digit' })} h` : 'Hora por confirmar'}</span>
    </footer>
    {competition && <p className={styles.nextComp}>{competition}</p>}
  </article>;
}

/** «Cómo va»: puesto, puntos y goles en grande, y los últimos cinco resultados con el escudo del rival. */
export function FormCard({ position, points, goalsFor, goalsAgainst, last }: {
  position?: number; points?: number; goalsFor: number; goalsAgainst: number; last: Match[];
}) {
  return <article className={`${styles.card} ${styles.form}`}>
    <header className={styles.cardHead}><p className={styles.eyebrow}>Cómo va</p></header>
    <dl className={styles.figures}>
      <div><dt>Puesto</dt><dd>{position ? <>{position}<span className={styles.ord}>º</span></> : '–'}</dd></div>
      <div><dt>Puntos</dt><dd>{points ?? '–'}</dd></div>
      <div><dt>Goles</dt><dd>{goalsFor}<span className={styles.sep}>–</span>{goalsAgainst}</dd></div>
    </dl>
    <p className={styles.eyebrow}>Últimos partidos</p>
    {last.length ? <ol className={styles.lastList}>{last.map(match => {
      const result = resultFor(match)!;
      const goals = goalsOf(match);
      const rival = rivalName(match);
      return <li key={match.id} title={`${formLabel[result]} ${goals.own}-${goals.rival} ${match.clubSide === 'home' ? 'contra' : 'en'} ${rival}`}>
        <span className={`${styles.lastScore} ${styles[`r${result}`]}`}>{match.score!.home}-{match.score!.away}</span>
        <Crest name={rival} size={34} />
        <small>{match.clubSide === 'home' ? 'Casa' : 'Fuera'}</small>
        <span className="sr-only">{formLabel[result]} contra {rival}</span>
      </li>;
    })}</ol> : <p className={styles.muted}>Todavía no ha jugado ningún partido.</p>}
  </article>;
}

/** Fila de partido para el panel de partidos: fecha en bloque, cruce, jornada y hora o resultado. */
export function MatchRow({ match }: { match: Match }) {
  const result = resultFor(match);
  const own = clubName(match);
  const side = (name: string) => name === own ? <b className={styles.own}>{name}</b> : <span>{name}</span>;
  return <li className={styles.row}>
    <span className={styles.day}>
      {match.date
        ? <><small>{dateLabel(match.date, { weekday: 'short' }).replace('.', '')}</small><b>{dateLabel(match.date, { day: 'numeric' })}</b><small>{dateLabel(match.date, { month: 'short' }).replace('.', '')}</small></>
        : <small>Sin fecha</small>}
    </span>
    <span className={styles.rowMain}>
      <span className={styles.rowTeams}><Crest name={rivalName(match)} size={26} />{side(match.home)}<i aria-hidden>–</i>{side(match.away)}</span>
      <small>Jornada {match.round} · {match.clubSide === 'home' ? 'En casa' : 'Fuera'}{match.venue ? ` · ${match.venue}` : ''}</small>
    </span>
    {result && match.score
      ? <span className={`${styles.pill} ${styles[`r${result}`]}`} title={formLabel[result]}>{match.score.home}-{match.score.away}</span>
      : <span className={styles.pill}>{match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : match.status === 'postponed' ? 'Aplazado' : 'Por fijar'}</span>}
  </li>;
}

export function MatchRows({ matches, empty }: { matches: Match[]; empty: string }) {
  if (!matches.length) return <p className={styles.panelEmpty}>{empty}</p>;
  return <ul className={styles.rows}>{matches.map(match => <MatchRow key={match.id} match={match} />)}</ul>;
}

/** Clasificación compacta para la ficha del equipo: la fila del Retuerto destacada. */
export function MiniStandings({ rows }: { rows: Standing[] }) {
  if (!rows.length) return <p className={styles.panelEmpty}>La federación no publica clasificación para esta competición o todavía no se ha sincronizado.</p>;
  return <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Clasificación">
    <table className={styles.table}>
      <thead><tr>
        <th scope="col" title="Posición">#</th><th scope="col" className={styles.left}>Equipo</th>
        <th scope="col" title="Partidos jugados">PJ</th><th scope="col" title="Ganados">G</th><th scope="col" title="Empatados">E</th><th scope="col" title="Perdidos">P</th>
        <th scope="col" title="Goles a favor" className={styles.wide}>GF</th><th scope="col" title="Goles en contra" className={styles.wide}>GC</th>
        <th scope="col" title="Diferencia de goles">DG</th><th scope="col" title="Puntos">Pts</th>
      </tr></thead>
      <tbody>{rows.map(row => {
        const diff = row.for - row.against;
        return <tr key={`${row.position}-${row.club}`} className={row.teamId ? styles.mine : undefined} aria-current={row.teamId ? 'true' : undefined}>
          <td><span className={`${styles.pos} ${row.position === 1 ? styles.leader : ''}`}>{row.position}</span></td>
          <th scope="row" className={styles.left}><span className={styles.club}><Crest name={row.club} club={Boolean(row.teamId)} size={24} />
            {row.teamId ? <Link href={`/equipos/${row.teamId}`}>{row.club}</Link> : <span>{row.club}</span>}</span></th>
          <td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td>
          <td className={styles.wide}>{row.for}</td><td className={styles.wide}>{row.against}</td>
          <td className={diff > 0 ? styles.plus : diff < 0 ? styles.minus : undefined}>{diff > 0 ? '+' : ''}{diff}</td>
          <td className={styles.points}>{row.points}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
