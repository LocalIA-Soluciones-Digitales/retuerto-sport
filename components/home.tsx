import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, House, MapPin } from 'lucide-react';
import { dayKey, fromKey } from '../lib/calendar-dates';
import { dateLabel } from '../lib/dates';
import type { Category, Match, Team } from '../lib/models';
import { formLabel, formShort, resultFor } from '../lib/stats';
import type { TeamRow } from '../lib/team-rows';
import { Crest } from './players';
import { ScrollRail } from './scroll-rail';
import styles from './home.module.css';

/** Franja de portada con cabecera de sección (antetítulo, título y enlace a la sección completa). */
export function HomeSection({ id, eyebrow, title, action, tone = 'white', children }: {
  id?: string; eyebrow?: string; title: string; action?: { href: string; label: string }; tone?: 'white' | 'grey'; children: React.ReactNode;
}) {
  return <section id={id} className={`${styles.section} ${tone === 'grey' ? styles.grey : ''}`}>
    <div className={styles.inner}>
      <header className={styles.head}>
        <div>{eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}<h2>{title}</h2></div>
        {action && <Link href={action.href} className={styles.action}>{action.label} <ArrowRight size={15} aria-hidden /></Link>}
      </header>
      {children}
    </div>
  </section>;
}

const daysLeft = (match: Match, today: string) => {
  if (!match.date) return null;
  const diff = Math.round((fromKey(dayKey(match.date)).getTime() - fromKey(today).getTime()) / 86_400_000);
  return diff <= 0 ? 'Hoy' : diff === 1 ? 'Mañana' : `Faltan ${diff} días`;
};

/** Tarjeta blanca del próximo partido de un equipo, para la cabecera de la portada. */
function NextCard({ match, team, today }: { match: Match; team?: Team; today: string }) {
  const left = daysLeft(match, today);
  return <article className={styles.next}>
    <header>
      <span><b>{team?.name ?? 'Retuerto'}</b> · Jornada {match.round}</span>
      {left && <em>{left}</em>}
    </header>
    <div className={styles.nextSides}>
      <span className={match.clubSide === 'home' ? styles.ownSide : undefined}><Crest name={match.home} club={match.clubSide === 'home'} size={52} /><b>{match.home}</b></span>
      <i>vs</i>
      <span className={match.clubSide === 'away' ? styles.ownSide : undefined}><Crest name={match.away} club={match.clubSide === 'away'} size={52} /><b>{match.away}</b></span>
    </div>
    <footer>
      <strong>{match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Fecha por confirmar'}</strong>
      <span>{match.clubSide === 'home' ? <House size={13} aria-hidden /> : <MapPin size={13} aria-hidden />}{match.venue || 'Campo por confirmar'}</span>
      <span>{match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Hora por confirmar'}</span>
    </footer>
  </article>;
}

/** Cabecera de la portada: foto del campo, nombre del club y los próximos partidos más importantes. */
export function HomeHero({ photo, crest, season, teamCount, next, teams, today }: {
  photo: string; crest?: string; season: string; teamCount: number; next: Match[]; teams: Team[]; today: string;
}) {
  return <section className={styles.hero}>
    <div className={styles.heroInner}>
      <div className={styles.heroCopy}>
        <p className={styles.heroKicker}>
          {/* eslint-disable-next-line @next/next/no-img-element -- escudo ya recortado */}
          {crest && <img src={crest} alt="" width={34} height={34} />}
          Barakaldo · Desde 1923 · Temporada {season}
        </p>
        <h1><em>Retuerto</em> Sport</h1>
        <p className={styles.heroLead}>{teamCount} equipos, del primer equipo a los benjamines. Partidos, resultados y toda la cantera de Ibarreta.</p>
        <div className={styles.heroCta}>
          <Link href="/partidos" className={styles.ctaSolid}>Partidos y resultados</Link>
          <Link href="/equipos" className={styles.ctaGhost}>Nuestros equipos</Link>
        </div>
      </div>
      <div className={styles.heroSide}>
        <div className={styles.heroMedia} aria-hidden>
          <Image src={photo} alt="" fill priority sizes="(min-width: 1000px) 55vw, 100vw" className={styles.heroPhoto} />
        </div>
        {next.length > 0 && <div className={styles.nextList}>
          {next.map(match => <NextCard key={match.id} match={match} team={teams.find(team => team.id === match.teamId)} today={today} />)}
        </div>}
      </div>
    </div>
  </section>;
}

/** Franja oscura con los últimos resultados, justo debajo de la cabecera. */
export function ResultsStrip({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  if (!matches.length) return null;
  return <section className={styles.strip} aria-label="Últimos resultados">
    <div className={styles.stripInner}>
      <p className={styles.stripTitle}>Últimos<br />resultados</p>
      <ScrollRail className={styles.rail}>
        {matches.map(match => {
          const result = resultFor(match);
          const team = teams.find(item => item.id === match.teamId);
          const line = (name: string, goals: number | undefined, own: boolean) =>
            <span className={own ? styles.ownLine : undefined}><span>{name}</span><b>{goals ?? '–'}</b></span>;
          return <li key={match.id}>
            <Link href={team ? `/equipos/${team.id}` : '/partidos?estado=resultados'}>
              <small>{team?.name ?? 'Retuerto'} · J{match.round}{result && <em className={styles[`b${result}`]}>{formLabel[result]}</em>}</small>
              {line(match.home, match.score?.home, match.clubSide === 'home')}
              {line(match.away, match.score?.away, match.clubSide === 'away')}
            </Link>
          </li>;
        })}
      </ScrollRail>
      <Link href="/partidos?estado=resultados" className={styles.stripAll}>Todos <ArrowRight size={14} aria-hidden /></Link>
    </div>
  </section>;
}

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;

/** «Cómo vamos»: todos los equipos en una tabla, agrupados por categoría. */
export function SeasonBoard({ rows, categories, updated }: { rows: TeamRow[]; categories: Category[]; updated?: string }) {
  const groups = [...categories].sort((a, b) => a.order - b.order)
    .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
    .filter(group => group.rows.length);
  return <div className={styles.board}>
    <table>
      <thead><tr><th scope="col">Equipo</th><th scope="col" className={styles.wide}>Liga</th><th scope="col" className={styles.num}>PJ</th><th scope="col" className={styles.num}>Pts</th><th scope="col">Racha</th><th scope="col" className={styles.wide}>Próximo</th></tr></thead>
      {groups.map(({ category, rows: list }) => <tbody key={category.id}>
        <tr className={styles.cat}><th colSpan={6} scope="colgroup">{category.name}</th></tr>
        {list.map(row => <tr key={row.team.id}>
          <th scope="row"><Link href={`/equipos/${row.team.id}`}>{row.team.name}</Link></th>
          <td className={styles.wide}>{row.competition || '–'}</td>
          <td className={styles.num}>{row.played}</td>
          <td className={`${styles.num} ${styles.pts}`}>{row.position ? `${row.position}º` : row.points ?? '–'}</td>
          <td><span className={styles.form} role="img" aria-label={row.form.length ? row.form.map(item => formLabel[item]).join(', ') : 'Sin resultados'}>
            {row.form.map((item, index) => <i key={index} className={styles[`f${item}`]}>{formShort[item]}</i>)}
          </span></td>
          <td className={styles.wide}>{row.next
            ? <span className={styles.nextCell}><small>{row.next.date ? dateLabel(row.next.date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Sin fecha'}</small><Crest name={rivalOf(row.next)} size={20} />{rivalOf(row.next)}</span>
            : <small className={styles.none}>Sin partidos</small>}</td>
        </tr>)}
      </tbody>)}
    </table>
    {updated && <p className={styles.note}>Puntos calculados con los resultados de la Federación Vizcaína de Fútbol, actualizados el {updated}.</p>}
  </div>;
}

/** Los dos próximos partidos que van en la cabecera: el del primer equipo y el siguiente de otro equipo. */
export function headlineMatches(upcoming: Match[], firstTeamId?: string) {
  const dated = upcoming.filter(match => match.date);
  const first = dated.find(match => match.teamId === firstTeamId);
  const other = dated.find(match => match.teamId !== firstTeamId && match.id !== first?.id);
  return [first, other].filter((match): match is Match => Boolean(match));
}

