import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import { categoryColor } from '../lib/insights';
import type { Category, CategoryId, FormResult, Match, Team } from '../lib/models';
import { formLabel, goalsOf, resultFor } from '../lib/stats';
import { Crest } from './players';
import styles from './home-board.module.css';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;
const cat = (id: CategoryId) => ({ '--cat': categoryColor[id] }) as React.CSSProperties;

/** Etiqueta de equipo: categoría en versalitas y nombre del equipo, siempre juntos. */
function TeamLabel({ team, category }: { team?: Team; category?: string }) {
  if (!team) return null;
  return <Link href={`/equipos/${team.id}`} className={styles.team} style={cat(team.categoryId)}>
    <small>{category ?? ''}</small><strong>{team.name}</strong>
  </Link>;
}

/** Agenda de la semana agrupada por día. Cada fila dice primero de qué equipo es. */
export function FixtureBoard({ matches, teams, categories }: { matches: Match[]; teams: Team[]; categories: Category[] }) {
  if (!matches.length) return <p className={styles.empty}>No hay partidos programados esta semana.</p>;
  const days = new Map<string, Match[]>();
  for (const match of matches) {
    const day = match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Fecha por confirmar';
    days.set(day, [...(days.get(day) ?? []), match]);
  }
  return <div className={styles.fixtures}>
    {[...days].map(([day, list]) => <section key={day} className={styles.day}>
      <h3 className={styles.dayTitle}>{day}</h3>
      <ul className={styles.rows}>{list.map(match => {
        const team = teams.find(item => item.id === match.teamId);
        const category = team && categories.find(item => item.id === team.categoryId)?.name;
        const home = match.clubSide === 'home';
        return <li key={match.id} className={styles.fixture}>
          <span className={styles.time}>{match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Por fijar'}</span>
          <TeamLabel team={team} category={category} />
          <span className={styles.rival}>
            <span className={home ? styles.home : styles.away}>{home ? 'Local' : 'Fuera'}</span>
            <Crest name={rivalOf(match)} size={30} />
            <span className={styles.rivalName}>{home ? 'vs' : 'en'} {rivalOf(match)}</span>
          </span>
          <span className={styles.venue}>{match.venue}</span>
        </li>;
      })}</ul>
    </section>)}
  </div>;
}

export interface TeamRow {
  team: Team;
  competition: string;
  position?: number;
  points?: number;
  played: number;
  form: FormResult[];
  last?: Match;
  next?: Match;
}

/** Todos los equipos de un vistazo, por categoría: posición, forma, último resultado y próximo partido. */
export function TeamBoard({ rows, categories }: { rows: TeamRow[]; categories: Category[] }) {
  const groups = [...categories].sort((a, b) => a.order - b.order)
    .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
    .filter(group => group.rows.length);
  return <div className={styles.board}>
    <div className={styles.boardHead} aria-hidden>
      <span>Equipo</span><span>{rows.some(row => row.position) ? 'Pos.' : 'Puntos'}</span><span>Forma</span><span>Último resultado</span><span>Próximo partido</span>
    </div>
    {groups.map(({ category, rows: list }) => <section key={category.id} className={styles.group} style={cat(category.id)}>
      <h3 className={styles.groupTitle}><span className={styles.swatch} />{category.name}<small>{list.length} {list.length === 1 ? 'equipo' : 'equipos'}</small></h3>
      <ul className={styles.rows}>{list.map(row => {
        const result = row.last && resultFor(row.last);
        const goals = row.last && goalsOf(row.last);
        return <li key={row.team.id}>
          <Link href={`/equipos/${row.team.id}`} className={styles.teamRow}>
            <span className={styles.teamCell}><strong>{row.team.name}</strong><small>{row.competition}</small></span>
            <span className={styles.position} aria-label={row.position ? `Posición ${row.position}` : row.points !== undefined ? `${row.points} puntos en ${row.played} partidos` : undefined}>
              {row.position
                ? <>{row.position}<sup>º</sup>{row.points !== undefined && <small>{row.points} pts</small>}</>
                : row.points !== undefined ? <>{row.points}<small>pts · {row.played} PJ</small></> : '–'}
            </span>
            <span className={styles.form} aria-label={row.form.length ? `Forma: ${row.form.map(item => formLabel[item]).join(', ')}` : 'Sin partidos'}>
              {row.form.length ? row.form.map((item, index) => <i key={index} className={styles[`f${item}`]} />) : <small>Sin partidos</small>}
            </span>
            <span className={styles.last}>
              <em className={styles.cellLabel}>Último</em>
              {row.last && result && goals
                ? <><b className={styles[`r${result}`]}>{goals.own}-{goals.rival}</b><span>{rivalOf(row.last)}</span></>
                : <small>—</small>}
            </span>
            <span className={styles.next}>
              <em className={styles.cellLabel}>Próximo</em>
              {row.next
                ? <><span>{row.next.clubSide === 'home' ? 'vs' : 'en'} {rivalOf(row.next)}</span><small>{row.next.date ? dateLabel(row.next.date, row.next.timeTbd ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Fecha por confirmar'}</small></>
                : <small>Sin partidos programados</small>}
            </span>
            <ArrowRight className={styles.go} size={18} aria-hidden />
          </Link>
        </li>;
      })}</ul>
    </section>)}
  </div>;
}
