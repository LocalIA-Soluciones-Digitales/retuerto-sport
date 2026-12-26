import Link from 'next/link';
import type { CSSProperties } from 'react';
import { CalendarPlus, Flame, House, Mountain, Shield, Star, Target, Trophy, Zap } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import { categoryColor, type Badge, type Fact, type Podium, type TeamSummary, type TimelinePoint } from '../lib/insights';
import type { Category, FormResult, Match, Team } from '../lib/models';
import { formLabel, goalsOf, resultFor } from '../lib/stats';
import { FormBadges } from './content';
import { ClubMark } from './club-mark';
import { Crest } from './players';
import { Favorite } from './preferences';

const icons = { flame: Flame, shield: Shield, house: House, zap: Zap, trophy: Trophy, star: Star, target: Target, mountain: Mountain };
const tint = (color: string) => ({ '--cat': color }) as CSSProperties;

export function CategoryTag({ team, categories }: { team: Team; categories?: Category[] }) {
  const name = categories?.find(item => item.id === team.categoryId)?.name;
  return <span className="cat-tag" style={tint(categoryColor[team.categoryId])}><span className="cat-dot" />{name ?? team.name}</span>;
}

/** Cinta de últimos resultados que se desliza sola (se detiene al pasar el ratón). */
export function ResultsTicker({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  if (!matches.length) return null;
  const items = matches.map(match => {
    const team = teams.find(item => item.id === match.teamId);
    const result = resultFor(match);
    return { match, team, result };
  });
  const list = (hidden: boolean) => <ul aria-hidden={hidden || undefined}>{items.map(({ match, team, result }) => <li key={match.id}>
    {team && <span className="ticker-team" style={tint(categoryColor[team.categoryId])}>{team.name}</span>}
    <span className={match.clubSide === 'home' ? 'club-name' : undefined}>{match.home}</span>
    <b className={result ? `ticker-score result-${result}` : 'ticker-score'}>{match.score?.home}-{match.score?.away}</b>
    <span className={match.clubSide === 'away' ? 'club-name' : undefined}>{match.away}</span>
  </li>)}</ul>;
  return <section className="ticker" aria-label="Últimos resultados">
    <span className="ticker-label">Resultados</span>
    <div className="ticker-track"><div className="ticker-move">{list(false)}{list(true)}</div></div>
  </section>;
}

/** Tira de la temporada: un cuadro por partido, coloreado por resultado. */
export function SeasonStrip({ points, compact = false }: { points: TimelinePoint[]; compact?: boolean }) {
  if (!points.length) return null;
  return <ol className={compact ? 'strip strip-compact' : 'strip'} aria-label="Resultados de la temporada, del primero al último">
    {points.map((point, index) => <li key={point.match.id} className={`result-${point.result}`}
      title={`J${point.match.round} · ${point.match.clubSide === 'home' ? 'vs' : 'en'} ${point.rivalName}: ${point.own}-${point.rival} (${formLabel[point.result]})`}>
      {compact ? <span className="sr-only">{formLabel[point.result]}</span> : <><b>{point.own}-{point.rival}</b><small>J{point.match.round || index + 1}</small></>}
    </li>)}
  </ol>;
}

/** Escalera de puntos: cuántos puntos lleva el equipo tras cada partido. */
export function PointsChart({ points }: { points: TimelinePoint[] }) {
  if (points.length < 2) return null;
  const max = points.length * 3;
  const last = points[points.length - 1];
  const pace = Math.round((last.points / max) * 100);
  return <figure className="panel chart">
    <figcaption><strong>Puntos jornada a jornada</strong><span>{last.points} de {max} posibles · {pace} % de rendimiento</span></figcaption>
    <div className="columns" role="list">
      {points.map(point => <div role="listitem" key={point.match.id} className="column" title={`Tras J${point.match.round}: ${point.points} puntos`}>
        <span className={`column-bar result-${point.result}`} style={{ height: `${Math.max(4, (point.points / max) * 100)}%` }}><span className="column-value">{point.points}</span></span>
        <span className="column-label">{point.match.round || ''}</span>
      </div>)}
    </div>
    <p className="note">Cada columna es un partido. El color indica si se ganó, empató o perdió.</p>
  </figure>;
}

/** Goles por partido: a favor hacia arriba, en contra hacia abajo. */
export function GoalsChart({ points }: { points: TimelinePoint[] }) {
  if (points.length < 2) return null;
  const max = Math.max(1, ...points.map(point => Math.max(point.own, point.rival)));
  return <figure className="panel chart">
    <figcaption><strong>Goles en cada partido</strong><span><i className="key key-for" /> a favor <i className="key key-against" /> en contra</span></figcaption>
    <div className="diverging" role="list">
      {points.map(point => <div role="listitem" key={point.match.id} className="div-col" title={`J${point.match.round} ${point.match.clubSide === 'home' ? 'vs' : 'en'} ${point.rivalName}: ${point.own}-${point.rival}`}>
        <span className="div-up"><span style={{ height: `${(point.own / max) * 100}%` }}>{point.own > 0 && <i>{point.own}</i>}</span></span>
        <span className="div-down"><span style={{ height: `${(point.rival / max) * 100}%` }}>{point.rival > 0 && <i>{point.rival}</i>}</span></span>
      </div>)}
    </div>
  </figure>;
}

/** Reparto de victorias, empates y derrotas en una barra. */
export function ResultBar({ won, drawn, lost, labels = false }: { won: number; drawn: number; lost: number; labels?: boolean }) {
  const total = won + drawn + lost;
  if (!total) return null;
  const parts: [FormResult, number][] = [['W', won], ['D', drawn], ['L', lost]];
  return <div className="result-bar-wrap">
    <span className="result-bar" role="img" aria-label={`${won} victorias, ${drawn} empates, ${lost} derrotas`}>
      {parts.map(([key, value]) => value > 0 && <span key={key} className={`result-${key}`} style={{ flexGrow: value }} />)}
    </span>
    {labels && <span className="result-bar-labels"><span>{won} V</span><span>{drawn} E</span><span>{lost} D</span></span>}
  </div>;
}

export function BadgeList({ items, empty }: { items: Badge[]; empty?: string }) {
  if (!items.length) return empty ? <p className="empty">{empty}</p> : null;
  return <ul className="badges">{items.map(item => {
    const Icon = icons[item.icon];
    return <li key={item.id} className={`badge badge-${item.tone}`}>
      <span className="medal"><Icon size={24} aria-hidden /></span>
      <span><strong>{item.title}</strong><small>{item.detail}</small></span>
    </li>;
  })}</ul>;
}

/** Cromo de un equipo: para coleccionar a toda la cantera. */
export function TeamCromo({ summary, categories, badgeCount, crest }: { summary: TeamSummary; categories: Category[]; badgeCount: number; crest: string | null }) {
  const { team, stats } = summary;
  const category = categories.find(item => item.id === team.categoryId);
  return <article className="cromo" style={tint(categoryColor[team.categoryId])}>
    <Link href={`/equipos/${team.id}`} className="cromo-link">
      <span className="cromo-top"><span>{category?.name}</span>{badgeCount > 0 && <span className="cromo-badges"><Trophy size={13} aria-hidden /> {badgeCount}</span>}</span>
      <span className="cromo-crest">{crest ? <ClubMark crest={crest} size={52} /> : <Crest name={team.name} club size={46} />}</span>
      <strong className="cromo-name">{team.name}</strong>
      {stats.played ? <>
        <span className="cromo-stats">
          <span><b>{stats.played}</b>PJ</span><span><b>{stats.won}</b>V</span><span><b>{stats.drawn}</b>E</span><span><b>{stats.lost}</b>D</span><span><b>{stats.goalsFor}</b>GF</span>
        </span>
        <ResultBar won={stats.won} drawn={stats.drawn} lost={stats.lost} />
        <span className="cromo-form"><FormBadges form={stats.form} /></span>
      </> : <span className="cromo-empty">Todavía sin partidos jugados</span>}
    </Link>
    <Favorite team={team} />
  </article>;
}

export function FactCards({ facts }: { facts: Fact[] }) {
  if (!facts.length) return null;
  return <div className="facts" tabIndex={0} role="region" aria-label="Datos curiosos">{facts.map(fact => {
    const Icon = icons[fact.icon];
    const body = <><span className="fact-icon"><Icon size={22} aria-hidden /></span><span className="fact-title">{fact.title}</span><strong className="fact-value">{fact.value}</strong><span className="fact-detail">{fact.detail}</span></>;
    return fact.href ? <Link key={fact.title} href={fact.href} className="fact">{body}</Link> : <div key={fact.title} className="fact">{body}</div>;
  })}</div>;
}

/** Top 5 de equipos del club por métrica. */
export function Podiums({ items }: { items: Podium[] }) {
  if (!items.length) return null;
  return <div className="podiums">{items.map(podium => <section key={podium.key} className="panel podium">
    <h3>{podium.title}<small>{podium.unit}</small></h3>
    <ol>{podium.rows.map((row, index) => <li key={row.team.id} className={index === 0 ? 'podium-first' : undefined} style={tint(categoryColor[row.team.categoryId])}>
      <span className={index < 3 ? `rank rank-${index + 1}` : 'rank'}>{index + 1}</span>
      <Link href={`/equipos/${row.team.id}`}><span className="cat-dot" />{row.team.name}</Link>
      <b>{row.label}</b>
    </li>)}</ol>
  </section>)}</div>;
}

/** Mapa de calor: todos los equipos y todos sus partidos de un vistazo. */
export function ResultsHeatmap({ rows }: { rows: { team: Team; points: TimelinePoint[] }[] }) {
  const visible = rows.filter(row => row.points.length);
  if (!visible.length) return null;
  const columns = Math.max(...visible.map(row => row.points.length));
  return <div className="heatmap panel">
    <div className="heatmap-scroll" tabIndex={0} role="region" aria-label="Resultados de cada equipo partido a partido">
      <table>
        <thead><tr><th scope="col">Equipo</th>{Array.from({ length: columns }, (_, index) => <th scope="col" key={index}>{index + 1}</th>)}</tr></thead>
        <tbody>{visible.map(({ team, points }) => <tr key={team.id}>
          <th scope="row" style={tint(categoryColor[team.categoryId])}><Link href={`/equipos/${team.id}`}><span className="cat-dot" />{team.name}</Link></th>
          {Array.from({ length: columns }, (_, index) => {
            const point = points[index];
            return <td key={index}>{point && <span className={`heat result-${point.result}`} title={`${point.match.clubSide === 'home' ? 'vs' : 'en'} ${point.rivalName}: ${point.own}-${point.rival}`}>{point.own}-{point.rival}</span>}</td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <p className="legend"><span><i className="heat result-W" /> Victoria</span><span><i className="heat result-D" /> Empate</span><span><i className="heat result-L" /> Derrota</span><span>Cada columna es un partido, en orden.</span></p>
  </div>;
}

/** Botón para llevarse el calendario de un equipo al móvil. */
export function CalendarButton({ team }: { team: Team }) {
  return <a className="button cal-button" href={`/calendario/${team.id}.ics`} download={`${team.id}.ics`}>
    <CalendarPlus size={17} aria-hidden /> Añadir a mi calendario
  </a>;
}

/** Tarjeta de matchday: escudos grandes y datos del partido. */
export function MatchdayCard({ match, team, children }: { match: Match; team?: Team; children?: React.ReactNode }) {
  const when = match.date
    ? match.timeTbd ? `${dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long' })} · hora por confirmar` : dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : 'Fecha por confirmar';
  const goals = match.score ? goalsOf(match) : null;
  return <div className="matchday">
    <p className="matchday-meta">{team?.name ?? 'Próximo partido'} · Jornada {match.round}</p>
    <div className="matchday-teams">
      <span><Crest name={match.home} club={match.clubSide === 'home'} size={64} /><strong>{match.home}</strong></span>
      <span className="matchday-vs">{goals ? `${match.score!.home}-${match.score!.away}` : 'VS'}</span>
      <span><Crest name={match.away} club={match.clubSide === 'away'} size={64} /><strong>{match.away}</strong></span>
    </div>
    {children}
    <p className="matchday-when"><span className="first-letter">{when}</span> · {match.venue}</p>
  </div>;
}
