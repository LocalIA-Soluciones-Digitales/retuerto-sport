import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import { categoryColor } from '../lib/insights';
import type { Category, Match } from '../lib/models';
import { formLabel, formShort, goalsOf, resultFor } from '../lib/stats';
import type { TeamRow } from '../lib/team-rows';
import { Crest } from './players';
import styles from './team-cards.module.css';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;
const when = (match: Match) => match.date
  ? dateLabel(match.date, match.timeTbd ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  : 'Fecha por confirmar';

/** Ficha resumida de un equipo: nombre y liga, puntos, racha, último resultado y próximo partido. */
function TeamCard({ row }: { row: TeamRow }) {
  const result = row.last && resultFor(row.last);
  const goals = row.last && goalsOf(row.last);
  return <Link href={`/equipos/${row.team.id}`} className={styles.card} data-reveal>
    <div className={styles.top}>
      <div className={styles.title}><h3>{row.team.name}</h3><p>{row.competition || 'Competición por confirmar'}</p></div>
      <div className={styles.score}>
        {row.position ? <><b>{row.position}º</b><small>{row.points} pts</small></> : row.points !== undefined ? <><b>{row.points}</b><small>puntos</small></> : <><b>–</b><small>sin jugar</small></>}
      </div>
    </div>
    <div className={styles.stats}>
      <span><b>{row.played}</b> jugados</span>
      <span className={styles.form} aria-label={row.form.length ? `Últimos resultados: ${row.form.map(item => formLabel[item]).join(', ')}` : 'Sin resultados'}>
        {row.form.length ? row.form.map((item, index) => <i key={index} className={styles[`f${item}`]}>{formShort[item]}</i>) : <em>Sin resultados</em>}
      </span>
    </div>
    <dl className={styles.matches}>
      <div>
        <dt>Último</dt>
        <dd>{row.last && result && goals
          ? <><Crest name={rivalOf(row.last)} size={24} /><span className={styles.rival}>{rivalOf(row.last)}</span><b className={`${styles.result} ${styles[`r${result}`]}`}>{goals.own}-{goals.rival}</b></>
          : <span className={styles.none}>Todavía no ha jugado</span>}</dd>
      </div>
      <div>
        <dt>Próximo</dt>
        <dd>{row.next
          ? <><Crest name={rivalOf(row.next)} size={24} /><span className={styles.rival}>{row.next.clubSide === 'home' ? 'vs' : 'en'} {rivalOf(row.next)}</span><small className={styles.date}>{when(row.next)}</small></>
          : <span className={styles.none}>Sin partidos programados</span>}</dd>
      </div>
    </dl>
    <span className={styles.more}>Ver el equipo <ArrowRight size={15} aria-hidden /></span>
  </Link>;
}

/** Todos los equipos, sección por categoría (de mayor a menor edad). */
export function TeamCards({ rows, categories }: { rows: TeamRow[]; categories: Category[] }) {
  const groups = [...categories].sort((a, b) => a.order - b.order)
    .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
    .filter(group => group.rows.length);
  return <div className={styles.groups}>
    <nav className={styles.jump} aria-label="Ir a una categoría">
      {groups.map(({ category, rows: list }) => <a key={category.id} href={`#${category.id}`} style={{ '--cat': categoryColor[category.id] } as React.CSSProperties}>
        {category.name}<span>{list.length}</span>
      </a>)}
    </nav>
    {groups.map(({ category, rows: list }) => <section key={category.id} id={category.id} className={styles.group} style={{ '--cat': categoryColor[category.id] } as React.CSSProperties}>
      <header className={styles.groupHead}>
        <h2>{category.name}</h2>
        <p>{list.length} {list.length === 1 ? 'equipo' : 'equipos'}</p>
      </header>
      <div className={styles.grid}>{list.map(row => <TeamCard key={row.team.id} row={row} />)}</div>
    </section>)}
  </div>;
}

/** Accesos a cada categoría con sus equipos: para la portada. */
export function CategoryTiles({ rows, categories }: { rows: TeamRow[]; categories: Category[] }) {
  const groups = [...categories].sort((a, b) => a.order - b.order)
    .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
    .filter(group => group.rows.length);
  return <div className={styles.tiles}>
    {groups.map(({ category, rows: list }) => {
      const played = list.reduce((sum, row) => sum + row.played, 0);
      return <Link key={category.id} href={`/equipos#${category.id}`} className={styles.tile} data-reveal style={{ '--cat': categoryColor[category.id] } as React.CSSProperties}>
        <span className={styles.tileCount}>{list.length}<small>{list.length === 1 ? 'equipo' : 'equipos'}</small></span>
        <h3>{category.name}</h3>
        <p>{list.map(row => row.team.name).join(' · ')}</p>
        <span className={styles.tileFoot}>{played} partidos jugados <ArrowRight size={15} aria-hidden /></span>
      </Link>;
    })}
  </div>;
}
