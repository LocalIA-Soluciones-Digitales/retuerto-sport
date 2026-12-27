import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin, Megaphone, Pin, Users } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import type { Announcement, FormResult, Match, PlayerStat, Scorer, Standing, Team } from '../lib/models';
import { formLabel, formShort, resultFor } from '../lib/stats';
import { Favorite } from './preferences';
import { Crest } from './players';
import { playerUrl } from '../lib/players';
import { categoryColor } from '../lib/insights';

export const statusNames = { scheduled: 'Programado', postponed: 'Aplazado', finished: 'Finalizado', pending: 'Pendiente' };
/** «Pendiente» puede ser «sin fecha» o «jugado, sin resultado publicado»: se distingue para no confundir. */
export const statusLabel = (match: Match) =>
  match.status === 'pending' ? (match.date ? 'Sin resultado' : 'Fecha por fijar') : statusNames[match.status];

export function Heading({ title, href, action, as: Tag = 'h2' }: { title: string; href?: string; action?: string; as?: 'h2' | 'h3' }) {
  return <div className="section-heading"><Tag>{title}</Tag>{href && <Link href={href}>{action} <ArrowRight size={15} /></Link>}</div>;
}

function matchDate(match: Match) {
  if (!match.date) return 'Fecha por confirmar';
  return match.timeTbd
    ? `${dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short' })} · hora por confirmar`
    : dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function MatchCard({ match, team, showTeam = true }: { match: Match; team?: Team; showTeam?: boolean }) {
  const result = resultFor(match);
  return <article className="match-card">
    <div className="match-meta">
      <span style={team ? { '--cat': categoryColor[team.categoryId] } as React.CSSProperties : undefined}>{showTeam && team ? <Link href={`/equipos/${team.id}`}><span className="cat-dot" />{team.name}</Link> : null}{showTeam && team ? ' · ' : ''}Jornada {match.round}</span>
      {result ? <span className={`status result-${result}`}>{formLabel[result]}</span> : <span className={`status ${match.status}`}>{statusLabel(match)}</span>}
    </div>
    <div className="match-main">
      <div className="side"><Crest name={match.home} club={match.clubSide === 'home'} size={42} /><strong>{match.home}</strong><small>Local</small></div>
      <div className="score">{match.score ? `${match.score.home} – ${match.score.away}` : 'VS'}</div>
      <div className="side"><Crest name={match.away} club={match.clubSide === 'away'} size={42} /><strong>{match.away}</strong><small>Visitante</small></div>
    </div>
    <div className="match-footer"><span><CalendarDays size={14} />{matchDate(match)}</span><span><MapPin size={14} />{match.venue}</span></div>
  </article>;
}

export function MatchGrid({ matches, teams, showTeam = true, empty = 'No hay partidos para esta selección.' }: { matches: Match[]; teams: Team[]; showTeam?: boolean; empty?: string }) {
  if (!matches.length) return <p className="empty">{empty}</p>;
  return <div className="match-grid">{matches.map(match => <MatchCard key={match.id} match={match} showTeam={showTeam} team={teams.find(team => team.id === match.teamId)} />)}</div>;
}

/** Lista compacta de partidos agrupada por día, para la agenda. */
export function MatchList({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  if (!matches.length) return <p className="empty">No hay partidos para esta selección.</p>;
  const days = new Map<string, Match[]>();
  for (const match of matches) {
    const day = match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Sin fecha';
    days.set(day, [...(days.get(day) ?? []), match]);
  }
  return <div className="agenda">{[...days].map(([day, list]) => <section key={day} className="agenda-day">
    <h3>{day}</h3>
    <ul>{list.map(match => {
      const team = teams.find(item => item.id === match.teamId);
      const result = resultFor(match);
      return <li key={match.id}>
        <span className="agenda-time">{match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
        <span className="agenda-team" style={team ? { '--cat': categoryColor[team.categoryId] } as React.CSSProperties : undefined}>{team ? <Link href={`/equipos/${team.id}`}><span className="cat-dot" />{team.name}</Link> : null}</span>
        <span className="agenda-match">
          <span className={match.clubSide === 'home' ? 'agenda-side home club-name' : 'agenda-side home'}><span>{match.home}</span><Crest name={match.home} club={match.clubSide === 'home'} size={30} /></span>
          <b className={match.score ? 'agenda-score' : 'agenda-score agenda-vs'}>{match.score ? `${match.score.home} - ${match.score.away}` : 'vs'}</b>
          <span className={match.clubSide === 'away' ? 'agenda-side away club-name' : 'agenda-side away'}><Crest name={match.away} club={match.clubSide === 'away'} size={30} /><span>{match.away}</span></span>
        </span>
        <span className="agenda-venue">{match.venue}</span>
        {result ? <span className={`form-dot result-${result}`} title={formLabel[result]}>{formShort[result]}</span> : <span className={`status ${match.status}`}>{statusLabel(match)}</span>}
      </li>;
    })}</ul>
  </section>)}</div>;
}

export function TeamCard({ team, subtitle }: { team: Team; subtitle?: string }) {
  return <article className="team-tile"><Link href={`/equipos/${team.id}`}><span className="ball club-ball"><Users size={20} /></span><span><strong>{team.name}</strong>{subtitle && <small>{subtitle}</small>}</span><ArrowRight size={16} /></Link><Favorite team={team} /></article>;
}

export function AnnouncementGrid({ announcements }: { announcements: Announcement[] }) {
  if (!announcements.length) return <p className="empty">No hay anuncios publicados.</p>;
  return <div className="news-grid">{announcements.map(item => <article className={item.pinned ? 'news-card pinned' : 'news-card'} key={item.slug}>
    <div className="news-meta">{item.pinned ? <Pin size={15} /> : <Megaphone size={15} />}<span>{item.category} · {dateLabel(item.date, { day: 'numeric', month: 'short' })}</span></div>
    <h3><Link href={`/anuncios/${item.slug}`}>{item.title}</Link></h3><p>{item.excerpt}</p>
    <Link href={`/anuncios/${item.slug}`} aria-label={`Leer más: ${item.title}`} className="read-more">Leer más <ArrowRight size={15} /></Link>
  </article>)}</div>;
}

export function FormBadges({ form }: { form?: FormResult[] }) {
  if (!form?.length) return null;
  return <span className="form" role="img" aria-label={`Últimos resultados: ${form.map(item => formLabel[item]).join(', ')}`}>
    {form.map((item, index) => <span key={index} className={`form-dot result-${item}`} aria-hidden>{formShort[item]}</span>)}
  </span>;
}

export function Standings({ rows, caption }: { rows: Standing[]; caption: string }) {
  if (!rows.length) return <p className="empty">La federación no publica clasificación para esta competición o todavía no se ha sincronizado.</p>;
  const hasForm = rows.some(row => row.form?.length);
  const columns = [['Pos.', 'Posición'], ['Equipo', 'Equipo'], ['Pts', 'Puntos'], ['PJ', 'Partidos jugados'], ['PG', 'Ganados'], ['PE', 'Empatados'], ['PP', 'Perdidos'], ['GF', 'Goles a favor'], ['GC', 'Goles en contra'], ['DG', 'Diferencia de goles'], ...(hasForm ? [['Racha', 'Últimos resultados']] : [])];
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}><table><caption>{caption}</caption>
    <thead><tr>{columns.map(([short, full]) => <th key={short} scope="col" title={full}>{short}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={`${row.position}-${row.club}`} className={row.teamId ? 'highlight' : undefined}>
      <td>{row.position}</td><th scope="row"><span className="standing-club"><Crest name={row.club} club={Boolean(row.teamId)} size={26} />{row.teamId ? <Link href={`/equipos/${row.teamId}`}>{row.club}</Link> : <span>{row.club}</span>}</span></th><td><strong>{row.points}</strong></td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.for}</td><td>{row.against}</td><td>{row.for - row.against > 0 ? '+' : ''}{row.for - row.against}</td>
      {hasForm && <td><FormBadges form={row.form} /></td>}
    </tr>)}</tbody>
  </table></div>;
}

export function StatTiles({ items }: { items: [label: string, value: string | number, detail?: string][] }) {
  return <dl className="stat-tiles">{items.map(([label, value, detail]) => <div key={label}><dt>{label}</dt><dd>{value}{detail && <small>{detail}</small>}</dd></div>)}</dl>;
}

export function PlayerTable({ players, caption, teams }: { players: PlayerStat[]; caption: string; teams?: Team[] }) {
  if (!players.length) return <p className="empty">Todavía no hay actas sincronizadas para este equipo.</p>;
  const columns = [['Jugador', 'Jugador'], ...(teams ? [['Equipo', 'Equipo']] : []), ['Conv.', 'Convocatorias'], ['Tit.', 'Titularidades'], ['Supl.', 'Entradas desde el banquillo'], ['Min.', 'Minutos aproximados'], ['Goles', 'Goles'], ['Pen.', 'Goles de penalti'], ['TA', 'Tarjetas amarillas'], ['TR', 'Tarjetas rojas']];
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}><table><caption>{caption}</caption>
    <thead><tr>{columns.map(([short, full]) => <th key={short} scope="col" title={full}>{short}</th>)}</tr></thead>
    <tbody>{players.map(player => <tr key={`${player.teamId}-${player.playerId}`}>
      <th scope="row"><Link href={playerUrl(player.playerId)}>{player.name}</Link></th>
      {teams && <td><Link href={`/equipos/${player.teamId}`}>{teams.find(team => team.id === player.teamId)?.name}</Link></td>}
      <td>{player.called}</td><td>{player.starts}</td><td>{player.subIn}</td><td>{player.minutes}</td><td><strong>{player.goals}</strong></td><td>{player.penaltyGoals}</td>
      <td>{player.yellow ? <span className="card yellow">{player.yellow}</span> : 0}</td><td>{player.red ? <span className="card red">{player.red}</span> : 0}</td>
    </tr>)}</tbody>
  </table></div>;
}

export function ScorersTable({ scorers, caption }: { scorers: Scorer[]; caption: string }) {
  if (!scorers.length) return <p className="empty">No hay tabla de goleadores para esta competición.</p>;
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}><table className="compact"><caption>{caption}</caption>
    <thead><tr><th scope="col">#</th><th scope="col">Jugador</th><th scope="col">Equipo</th><th scope="col" title="Partidos jugados">PJ</th><th scope="col">Goles</th></tr></thead>
    <tbody>{scorers.map((scorer, index) => <tr key={`${scorer.name}-${index}`} className={scorer.teamId ? 'highlight' : undefined}>
      <td>{index + 1}</td><th scope="row">{scorer.name}</th><td>{scorer.club}</td><td>{scorer.played}</td>
      <td><strong>{scorer.goals}</strong>{scorer.penalties ? <small> ({scorer.penalties} pen.)</small> : null}</td>
    </tr>)}</tbody>
  </table></div>;
}
