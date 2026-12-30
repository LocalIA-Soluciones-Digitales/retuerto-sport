import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin, Share2 } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import type { Match, Standing } from '../lib/models';
import { formLabel, formShort, goalsOf, resultFor } from '../lib/stats';
import { matchUrl } from '../lib/match-detail';
import { zoneFor, zoneLabels, type StandingZones } from '../lib/standing-zones';
import { Crest } from './players';
import { CountUp } from './live';
import styles from './team-hub.module.css';
import { TeamSwitcherMobile } from './team-switcher-mobile';

export interface SwitcherGroup { id: string; name: string; teams: { id: string; name: string }[] }

/** Fila de equipos (como las pestañas de un club): «Todos» y cada equipo, agrupados por categoría. */
export function TeamSwitcher({ groups, current }: { groups: SwitcherGroup[]; current?: string }) {
  return <nav className={styles.switcher} aria-label="Elegir equipo">
    <TeamSwitcherMobile groups={groups} current={current} />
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
const rivalName = (match: Match) => match.clubSide === 'home' ? match.away : match.home;
const hourOf = (match: Match) => match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : null;

function Form({ form }: { form?: Standing['form'] }) {
  if (!form?.length) return null;
  return <span className={styles.miniForm} role="img" aria-label={`Racha: ${form.map(item => formLabel[item]).join(', ')}`}>
    {form.slice(-5).map((item, index) => <i key={index} className={styles[`r${item}`]}>{formShort[item]}</i>)}
  </span>;
}

/** Próximo partido: escudos, cuenta atrás, día, campo y hora; además, cómo llega el rival y el resultado de la ida. */
export function NextMatchCard({ match, teamName, rival, firstLeg }: { match?: Match; teamName: string; rival?: Standing; firstLeg?: Match }) {
  if (!match) return <article className={`${styles.card} ${styles.next}`}>
    <header className={styles.cardHead}><p className={styles.eyebrow}>Próximo partido</p></header>
    <div className={styles.nextEmpty}>
      <CalendarDays size={24} aria-hidden />
      <p><strong>Sin partido programado</strong>La federación suele publicar los horarios a mitad de semana.</p>
    </div>
  </article>;
  const days = match.date ? daysUntil(match.date) : null;
  const hour = hourOf(match);
  const when = match.date ? dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Fecha por confirmar';
  const share = `${match.home} – ${match.away} · ${when}${hour ? ` · ${hour} h` : ''}${match.venue ? ` · ${match.venue}` : ''}`;
  const leg = firstLeg && resultFor(firstLeg);
  return <article className={`${styles.card} ${styles.next}`} aria-label={`Próximo partido de ${teamName}: ${match.home} contra ${match.away}`}>
    <header className={styles.cardHead}>
      <p className={styles.eyebrow}>Próximo partido · Jornada {match.round}</p>
      {days !== null && <span className={styles.countdown}>{countdown(days)}</span>}
    </header>
    <Link href={matchUrl(match)} className={`${styles.versus} ${styles.previewLink}`} aria-label={`Ver previa del partido: ${match.home} contra ${match.away}`}>
      <div className={styles.side}><Crest name={match.home} club={match.clubSide === 'home'} size={52} /><strong>{match.home}</strong><small>Local</small></div>
      <span className={styles.vs} aria-hidden>VS</span>
      <div className={styles.side}><Crest name={match.away} club={match.clubSide === 'away'} size={52} /><strong>{match.away}</strong><small>Visitante</small></div>
      <span className={styles.previewLinkLabel}>Ver previa del partido <ArrowRight size={14} aria-hidden /></span>
    </Link>
    {(rival || firstLeg) && <div className={styles.scout}>
      {rival && <span><small>Rival</small><b>{rival.position}º</b> · {rival.points} pts <Form form={rival.form} /></span>}
      {firstLeg && leg && <span><small>Ida</small><b className={`${styles.legScore} ${styles[`r${leg}`]}`}>{firstLeg.score!.home}-{firstLeg.score!.away}</b>{firstLeg.clubSide === 'home' ? 'en casa' : 'fuera'}</span>}
    </div>}
    <footer className={styles.nextFoot}>
      <span className={styles.when}>{when}</span>
      {match.venue && <span className={styles.venue}><MapPin size={13} aria-hidden />{match.venue}</span>}
      <span className={styles.hour}>{hour ? `${hour} h` : 'Hora por confirmar'}</span>
      <a className={styles.share} href={`https://wa.me/?text=${encodeURIComponent(`⚽ ${share}`)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartir por WhatsApp" title="Compartir por WhatsApp"><Share2 size={15} aria-hidden /></a>
    </footer>
  </article>;
}

/** «Cómo va»: puesto, puntos y goles, distancias en la tabla y los últimos cinco resultados con el escudo del rival. */
export function FormCard({ position, points, goalsFor, goalsAgainst, last, gaps = [], positionZone }: {
  position?: number; points?: number; goalsFor: number; goalsAgainst: number; last: Match[]; gaps?: string[]; positionZone?: string;
}) {
  return <article className={`${styles.card} ${styles.form}`}>
    <header className={styles.cardHead}><p className={styles.eyebrow}>Cómo va</p>{positionZone && <span className={styles.positionZone}>{positionZone}</span>}</header>
    <dl className={styles.figures}>
      <div><dt>Puesto</dt><dd>{position ? <>{position}<span className={styles.ord}>º</span></> : '–'}</dd></div>
      <div><dt>Puntos</dt><dd>{points !== undefined ? <CountUp value={points} /> : '–'}</dd></div>
      <div><dt>Goles</dt><dd><CountUp value={goalsFor} /><span className={styles.sep}>–</span><CountUp value={goalsAgainst} /></dd></div>
    </dl>
    {gaps.length > 0 && <ul className={styles.gaps}>{gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>}
    <p className={styles.eyebrowMuted}>Últimos partidos</p>
    {last.length ? <ol className={styles.lastList}>{last.map(match => {
      const result = resultFor(match)!;
      const goals = goalsOf(match);
      const rival = rivalName(match);
      return <li key={match.id} title={`${formLabel[result]} ${goals.own}-${goals.rival} ${match.clubSide === 'home' ? 'contra' : 'en'} ${rival}`}>
        <span className={`${styles.lastScore} ${styles[`r${result}`]}`}>{match.score!.home}-{match.score!.away}</span>
        <Crest name={rival} size={26} />
        <small>{match.clubSide === 'home' ? 'Casa' : 'Fuera'}</small>
        <span className="sr-only">{formLabel[result]} contra {rival}</span>
      </li>;
    })}</ol> : <p className={styles.muted}>Todavía no ha jugado ningún partido.</p>}
  </article>;
}

/** Fila compacta con escudos, marcador/hora y acceso a la ficha del encuentro. */
export function MatchRow({ match }: { match: Match }) {
  const result = resultFor(match);
  const hour = hourOf(match);
  const status = match.status === 'postponed' ? 'Aplazado'
    : match.status === 'pending' ? 'Sin resultado' : hour ?? 'Hora por confirmar';
  const side = (name: string, home: boolean) => {
    const own = match.clubSide === (home ? 'home' : 'away');
    return <span className={`${styles.rowSide} ${home ? styles.rowHome : styles.rowAway}`}>
      <Crest name={name} club={own} size={22} />
      <span className={own ? styles.own : undefined}>{name}</span>
    </span>;
  };
  return <li className={styles.row}>
    <span className={styles.day}>
      {match.date
        ? <><small>{dateLabel(match.date, { weekday: 'short' }).replace('.', '')}</small><b>{dateLabel(match.date, { day: 'numeric' })} {dateLabel(match.date, { month: 'short' }).replace('.', '')}</b></>
        : <small>Sin fecha</small>}
    </span>
    <div className={styles.rowMain}>
      <Link href={matchUrl(match)} className={styles.rowLink}
        aria-label={`${match.home} contra ${match.away}, ${result && match.score ? `${match.score.home}-${match.score.away}, ${formLabel[result]}` : status}`}>
        <span className={styles.rowTeams}>
          {side(match.home, true)}
          <span className={styles.rowCenter}>
            {result && match.score
              ? <span className={`${styles.pill} ${styles.score} ${styles[`r${result}`]}`} title={formLabel[result]}>
                  <span>{match.score.home}–{match.score.away}</span><span className={styles.resultLetter}>{formShort[result]}</span>
                </span>
              : <span className={`${styles.pill} ${hour && match.status === 'scheduled' ? styles.time : styles.tbd}`}>{status}</span>}
          </span>
          {side(match.away, false)}
        </span>
      </Link>
      <small>Jornada {match.round} · {match.clubSide === 'home' ? 'En casa' : 'Fuera'}{match.venue ? ` · ${match.venue}` : ''}</small>
    </div>
  </li>;
}

export function MatchRows({ matches, empty }: { matches: Match[]; empty: string }) {
  if (!matches.length) return <p className={styles.panelEmpty}>{empty}</p>;
  return <ul className={styles.rows}>{matches.map(match => <MatchRow key={match.id} match={match} />)}</ul>;
}

/** Clasificación compacta: la fila del Retuerto destacada y la racha de cada equipo. */
export function MiniStandings({ rows, zones, showUnverified = false }: { rows: Standing[]; zones?: StandingZones; showUnverified?: boolean }) {
  if (!rows.length) return <p className={styles.panelEmpty}>La federación no publica clasificación para esta competición o todavía no se ha sincronizado.</p>;
  const hasForm = rows.some(row => row.form?.length);
  const shortZoneLabels = { promotion: 'Ascenso', playoff: 'Promoción', relegation: 'Descenso' } as const;
  return <>
    {zones && <div className={styles.zoneLegend} aria-label="Zonas de clasificación">
      {(Object.keys(zoneLabels) as (keyof typeof zoneLabels)[]).filter(zone => zones[zone].length > 0).map(zone => <span key={zone} className={styles.zoneLegendItem} title={zoneLabels[zone]}><i className={styles.zoneSwatch} data-zone={zone} aria-hidden /><span className={styles.zoneLabelFull}>{zoneLabels[zone]}</span><span className={styles.zoneLabelShort}>{shortZoneLabels[zone]}</span></span>)}
    </div>}
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Clasificación">
    <table className={styles.table}>
      <thead><tr>
        <th scope="col" title="Posición">#</th><th scope="col" className={styles.left}>Equipo</th>
        <th scope="col" title="Partidos jugados">PJ</th><th scope="col" title="Ganados">G</th><th scope="col" title="Empatados">E</th><th scope="col" title="Perdidos">P</th>
        <th scope="col" title="Goles a favor" className={styles.wide}>GF</th><th scope="col" title="Goles en contra" className={styles.wide}>GC</th>
        <th scope="col" title="Diferencia de goles" className={styles.wide}>DG</th>
        {hasForm && <th scope="col" title="Últimos resultados" className={styles.formCol}>Racha</th>}
        <th scope="col" title="Puntos">Pts</th>
      </tr></thead>
      <tbody>{rows.map(row => {
        const diff = row.for - row.against;
        const zone = zoneFor(row.position, zones);
        return <tr data-zone={zone} key={`${row.position}-${row.club}`} className={row.teamId ? styles.mine : undefined} aria-current={row.teamId ? 'true' : undefined}>
          <td><span className={`${styles.pos} ${row.position === 1 ? styles.leader : ''}`} title={zone ? zoneLabels[zone] : undefined}>{row.position}{zone && <span className="sr-only"> · {zoneLabels[zone]}</span>}</span></td>
          <th scope="row" className={styles.left}><span className={styles.club}><Crest name={row.club} club={Boolean(row.teamId)} size={20} />
            {row.teamId ? <Link href={`/equipos/${row.teamId}`}>{row.club}</Link> : <span>{row.club}</span>}</span></th>
          <td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td>
          <td className={styles.wide}>{row.for}</td><td className={styles.wide}>{row.against}</td>
          <td className={`${styles.wide} ${diff > 0 ? styles.plus : diff < 0 ? styles.minus : ''}`}>{diff > 0 ? '+' : ''}{diff}</td>
          {hasForm && <td className={styles.formCol}><Form form={row.form} /></td>}
          <td className={styles.points}>{row.points}</td>
        </tr>;
      })}</tbody>
    </table>
    </div>
    {zones ? <p className={styles.zoneNote}>Zonas orientativas según la posición actual. Pueden variar por arrastres o cambios de normativa. <a href={zones.source} target="_blank" rel="noopener noreferrer">Circular FVF {zones.circular} · 2026/27</a></p> : showUnverified && <p className={styles.zoneNote}>Zonas de ascenso y descenso pendientes de verificar con las bases de esta competición.</p>}
  </>;
}
