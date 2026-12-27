import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { crest } from '../lib/branding';
import { dateLabel } from '../lib/dates';
import type { Category, Match } from '../lib/models';
import { formLabel, formShort, goalsOf, resultFor } from '../lib/stats';
import type { TeamRow } from '../lib/team-rows';
import { Crest } from './players';
import { Favorite } from './preferences';
import styles from './team-cards.module.css';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;
const day = (match: Match) => match.date ? dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Fecha por confirmar';
const hour = (match: Match) => match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : null;

/** Cabecera de color con el escudo de fondo: hace de foto mientras el club no tenga fotos de cada equipo. */
function Cover({ title, kicker }: { title: string; kicker?: string }) {
  return <div className={styles.cover}>
    {/* eslint-disable-next-line @next/next/no-img-element -- escudo decorativo de fondo */}
    {crest && <img src={crest.src} alt="" aria-hidden className={styles.watermark} />}
    <span className={styles.stripes} aria-hidden />
    {kicker && <small>{kicker}</small>}
    <h3>{title}</h3>
  </div>;
}

/** Ficha de un equipo: liga, puntos y racha, último resultado y próximo partido. */
function TeamCard({ row, category }: { row: TeamRow; category?: string }) {
  const result = row.last && resultFor(row.last);
  const goals = row.last && goalsOf(row.last);
  return <div className={styles.cardWrap} data-reveal>
    <Link href={`/equipos/${row.team.id}`} className={styles.card}>
    <Cover title={row.team.name} kicker={category} />
    <div className={styles.body}>
      <p className={styles.league}>{row.competition || 'Competición por confirmar'}</p>
      <div className={styles.figure}>
        {row.position
          ? <p className={styles.big}>{row.position}<sup>º</sup><small>{row.points} puntos</small></p>
          : row.points !== undefined
            ? <p className={styles.big}>{row.points}<small>{row.points === 1 ? 'punto' : 'puntos'} · {row.played} PJ</small></p>
            : <p className={styles.big}>–<small>sin jugar</small></p>}
        <span className={styles.form} role="img" aria-label={row.form.length ? `Últimos resultados: ${row.form.map(item => formLabel[item]).join(', ')}` : 'Sin resultados'}>
          {row.form.map((item, index) => <i key={index} className={styles[`f${item}`]}>{formShort[item]}</i>)}
        </span>
      </div>
      <dl className={styles.matches}>
        <div>
          <dt>Próximo <span>{row.next ? [day(row.next), hour(row.next)].filter(Boolean).join(' · ') : ''}</span></dt>
          <dd>{row.next
            ? <><Crest name={rivalOf(row.next)} size={26} /><b>{rivalOf(row.next)}</b><small>{row.next.clubSide === 'home' ? 'En casa' : 'Fuera'}</small></>
            : <em>Sin partidos programados</em>}</dd>
        </div>
        <div>
          <dt>Último</dt>
          <dd>{row.last && result && goals
            ? <><Crest name={rivalOf(row.last)} size={26} /><b>{rivalOf(row.last)}</b><span className={`${styles.result} ${styles[`r${result}`]}`}>{goals.own}-{goals.rival}</span></>
            : <em>Todavía no ha jugado</em>}</dd>
        </div>
      </dl>
      <span className={styles.more}>Ver equipo <ArrowRight size={15} aria-hidden /></span>
    </div>
    </Link>
    {/* Fuera del enlace: marcar favorito sin entrar en el equipo. */}
    <span className={styles.fav}><Favorite team={row.team} /></span>
  </div>;
}

const groupsOf = (rows: TeamRow[], categories: Category[]) => [...categories].sort((a, b) => a.order - b.order)
  .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
  .filter(group => group.rows.length);

/** Todos los equipos, sección por categoría (de mayor a menor edad). El selector de equipos va encima. */
export function TeamCards({ rows, categories }: { rows: TeamRow[]; categories: Category[] }) {
  const groups = groupsOf(rows, categories);
  return <div className={styles.groups}>
    {groups.map(({ category, rows: list }) => <section key={category.id} id={category.id} className={styles.group}>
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
  return <div className={styles.tiles}>
    {groupsOf(rows, categories).map(({ category, rows: list }) =>
      <Link key={category.id} href={`/equipos#${category.id}`} className={styles.tile} data-reveal>
        <Cover title={category.name} kicker={`${list.length} ${list.length === 1 ? 'equipo' : 'equipos'}`} />
        <p className={styles.tileTeams}>{list.map(row => row.team.name).join(' · ')}</p>
        <span className={styles.more}>Ver {category.name.toLowerCase()} <ArrowRight size={15} aria-hidden /></span>
      </Link>)}
  </div>;
}
