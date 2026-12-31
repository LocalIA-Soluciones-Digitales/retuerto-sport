import Link from 'next/link';
import { ArrowRight, CalendarDays, House, MapPin, Shirt, Ticket, UserRound } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import type { Announcement, Match, Team } from '../lib/models';
import { formLabel, resultFor } from '../lib/stats';
import { matchUrl } from '../lib/match-detail';
import { Countdown, CountUp } from './live';
import { Crest } from './players';
import { ScrollRail } from './scroll-rail';
import styles from './inicio.module.css';

export interface Story { href: string; tag: string; title: string; photo: string; excerpt?: string; featured?: boolean }

/** Fotos del fondo del hero: pasan solas con un zoom lento, como en una retransmisión. */
const SLIDES = ['/fotos/jugadores.webp', '/fotos/celebracion.webp', '/fotos/duelo.webp'];
const SLIDE_SECONDS = 6;

/** Hero de la portada: foto del club a sangre, nombre, próximo partido y tarjetas destacadas. */
export function InicioBand({ season, stories, crest, children }: { season: string; stories: Story[]; crest?: string; children?: React.ReactNode }) {
  return <section className={styles.band}>
    <div className={styles.bandFx} aria-hidden>
      {SLIDES.map((src, i) => <span key={src} className={styles.slide} style={{ backgroundImage: `url(${src})`, animationDelay: `${i * SLIDE_SECONDS}s` }} />)}
      <span className={styles.shade} />
      <span className={styles.slash} />
      {/* eslint-disable-next-line @next/next/no-img-element -- escudo decorativo ya optimizado */}
      {crest && <img src={crest} alt="" className={styles.watermark} />}
    </div>
    <div className={styles.bandInner}>
      <div className={styles.bandCopy}>
        <p className={styles.kicker}><i aria-hidden /><span><span className={styles.place}>Barakaldo · </span>Desde 1923 · Temporada {season}</span></p>
        <h1 className={styles.title}><span className={styles.word}>Retuerto</span> <span className={`${styles.word} ${styles.outline}`}>Sport</span></h1>
        <p className={styles.lead}>El primer equipo, la cantera de Ibarreta y todo lo del club, en un sitio.</p>
        <div className={styles.dots} aria-hidden>
          {SLIDES.map((src, i) => <i key={src} style={{ animationDelay: `${i * SLIDE_SECONDS}s` }} />)}
        </div>
      </div>
      {children}
    </div>
    <StoryList stories={stories} className={styles.storiesBand} />
  </section>;
}

/** Tarjetas destacadas. En el ordenador van dentro del hero; en el móvil, más abajo (`MobileStories`). */
function StoryList({ stories, className }: { stories: Story[]; className?: string }) {
  return <ul className={`${styles.stories} ${className ?? ''}`} aria-label="Destacados">
    {stories.map(story => <li key={story.href} className={story.featured ? styles.featured : undefined}>
      <Link href={story.href} className={styles.story}>
        <span className={styles.storyImg} style={{ backgroundImage: `url(${story.photo})` }} aria-hidden />
        <small>{story.tag}</small>
        <b>{story.title}</b>
        {story.excerpt && <span className={styles.excerpt}>{story.excerpt}</span>}
        <span className={styles.more}>{story.featured ? 'Leer noticia' : 'Ver más'} <ArrowRight size={15} aria-hidden /></span>
      </Link>
    </li>)}
  </ul>;
}

/** En el móvil y la tableta, los destacados van después del resumen del equipo, no en el hero. */
export function MobileStories({ stories }: { stories: Story[] }) {
  // La noticia destacada ya sale justo debajo, en «Noticias».
  const items = stories.filter(story => !story.featured);
  if (!items.length) return null;
  return <section className={styles.storiesMobile} aria-labelledby="destacados-movil">
    <header className={styles.head}><h2 id="destacados-movil">Del club</h2></header>
    <StoryList stories={items} />
  </section>;
}

const side = (name: string, own: boolean) =>
  <span className={own ? styles.own : undefined}><Crest name={name} club={own} size={64} /><b>{name}</b></span>;

/** Próximo partido del equipo de la portada (el primer equipo o el favorito) con cuenta atrás. */
export function NextMatch({ match, competition, teamName, picker }: { match?: Match; competition?: string; teamName?: string; picker?: React.ReactNode }) {
  if (!match) return <article className={`${styles.card} ${styles.next}`}>
    <h2 className={styles.cardLabel}>Próximo partido</h2>
    {picker}
    <p className={styles.muted}>{teamName ? `${teamName}: la` : 'La'} federación aún no ha publicado el próximo partido.</p>
  </article>;
  const time = match.date && !match.timeTbd ? dateLabel(match.date, { hour: '2-digit', minute: '2-digit' }) : 'Hora por confirmar';
  return <article className={`${styles.card} ${styles.next}`}>
    <header className={styles.nextHead}>
      <h2>Próximo partido</h2>
      <span>{teamName ?? competition ?? 'Liga'} · J{match.round}</span>
    </header>
    {picker}
    <div className={styles.nextBody}>
      {match.date && <div className={styles.countdown}><Countdown date={match.date} /></div>}
      <div className={styles.versus}>
        {side(match.home, match.clubSide === 'home')}
        <div className={styles.when}>
          <small>{match.date ? dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Fecha por confirmar'}</small>
          <strong>{time}</strong>
        </div>
        {side(match.away, match.clubSide === 'away')}
      </div>
      <p className={styles.venue}>{match.clubSide === 'home' ? <House size={14} aria-hidden /> : <MapPin size={14} aria-hidden />}{match.venue || 'Campo por confirmar'}</p>
      <Link href={matchUrl(match)} className={styles.nextLink}>Ver previa <ArrowRight size={14} aria-hidden /></Link>
    </div>
  </article>;
}

/** Último resultado del equipo de la portada, en grande. */
export function LastResult({ match, teamName }: { match?: Match; teamName?: string }) {
  if (!match?.score) return null;
  const result = resultFor(match);
  return <Link href={matchUrl(match)} className={`${styles.card} ${styles.result}`} data-reveal>
    <header>
      <h2 className={styles.cardLabel}>Último resultado{teamName && <small className={styles.cardTeam}>{teamName}</small>}</h2>
      {result && <em className={styles[`r${result}`]}>{formLabel[result]}</em>}
    </header>
    <div className={styles.score}>
      <span className={match.clubSide === 'home' ? styles.own : undefined}><Crest name={match.home} club={match.clubSide === 'home'} size={44} /><b>{match.home}</b></span>
      <strong>{match.score.home}<i>–</i>{match.score.away}</strong>
      <span className={match.clubSide === 'away' ? styles.own : undefined}><Crest name={match.away} club={match.clubSide === 'away'} size={44} /><b>{match.away}</b></span>
    </div>
    <p className={styles.muted}>Jornada {match.round}{match.date ? ` · ${dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}</p>
  </Link>;
}

export interface NearbyRow { position: number; club: string; points: number; own: boolean }

/** Posición en la liga. En el móvil, además, los rivales de al lado en la tabla. */
export function Standing({ position, points, played, competition, teamId = 'primer-equipo', teamName, nearby = [] }: { position?: number; points?: number; played: number; competition?: string; teamId?: string; teamName?: string; nearby?: NearbyRow[] }) {
  return <Link href={`/equipos/${teamId}`} className={`${styles.card} ${styles.standing}`} data-reveal>
    <h2 className={styles.cardLabel}>Clasificación{teamName && <small className={styles.cardTeam}>{teamName}</small>}</h2>
    <p className={styles.big}>{position ? <><CountUp value={position} /><span className={styles.ord}>º</span></> : '–'}</p>
    <p className={`${styles.muted} ${styles.league}`}>{competition ?? 'Liga'}</p>
    <dl><div><dt>Puntos</dt><dd>{points !== undefined ? <CountUp value={points} /> : '–'}</dd></div><div><dt>Jugados</dt><dd><CountUp value={played} /></dd></div></dl>
    {nearby.length > 1 && <ol className={styles.nearby} aria-label="Equipos cercanos en la tabla">
      {nearby.map(row => <li key={`${row.position}-${row.club}`} className={row.own ? styles.nearbyOwn : undefined}>
        <span>{row.position}º</span><Crest name={row.club} club={row.own} size={24} /><b>{row.club}</b><strong>{row.points}<small> pts</small></strong>
      </li>)}
    </ol>}
    <span className={styles.link}>Ver clasificación <ArrowRight size={14} aria-hidden /></span>
  </Link>;
}

export function NewsList({ items }: { items: Announcement[] }) {
  if (!items.length) return null;
  return <section className={styles.section}>
    <header className={styles.head}><h2>Noticias</h2><Link href="/anuncios">Ver todas <ArrowRight size={14} aria-hidden /></Link></header>
    <ul className={styles.news}>
      {items.map(item => <li key={item.slug}>
        <Link href={`/anuncios/${item.slug}`}>
          <small>{item.category} · {dateLabel(item.date, { day: 'numeric', month: 'long' })}</small>
          <b>{item.title}</b>
          <span>{item.excerpt}</span>
        </Link>
      </li>)}
    </ul>
  </section>;
}

const QUICK = [
  { href: '/partidos', label: 'Partidos', icon: CalendarDays },
  { href: '/equipos', label: 'Equipos', icon: Shirt },
  { href: '/servicios#socios', label: 'Hazte socio', icon: UserRound },
  { href: '/servicios', label: 'Servicios', icon: Ticket },
];

export function QuickLinks() {
  return <nav className={styles.quick} aria-label="Accesos rápidos" data-reveal>
    {QUICK.map(({ href, label, icon: Icon }) => <Link key={href} href={href}><Icon size={22} aria-hidden /><span>{label}</span></Link>)}
  </nav>;
}

export function InicioGrid({ children }: { children: React.ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

export function InicioBody({ children }: { children: React.ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

/** Franja fina con el último resultado de cada equipo que se mueve sola (se para con el ratón encima). */
export function ResultsTicker({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  if (!matches.length) return null;
  return <section className={styles.ticker} aria-label="Últimos resultados" data-reveal>
    <p className={styles.tickerLabel}>Resultados</p>
    <ScrollRail className={styles.tickerRail}>
      {matches.map(match => {
        const result = resultFor(match);
        const team = teams.find(item => item.id === match.teamId);
        return <li key={match.id}>
          <Link href={team ? `/equipos/${team.id}` : '/partidos?estado=resultados'}>
            <i className={result ? styles[`d${result}`] : undefined} aria-label={result ? formLabel[result] : undefined} role="img" />
            <small>{team?.name ?? 'Retuerto'} · J{match.round}</small>
            <span className={match.clubSide === 'home' ? styles.own : undefined}>{match.home}<Crest name={match.home} club={match.clubSide === 'home'} size={24} /></span>
            <b>{match.score?.home ?? '–'}<em>–</em>{match.score?.away ?? '–'}</b>
            <span className={match.clubSide === 'away' ? styles.own : undefined}><Crest name={match.away} club={match.clubSide === 'away'} size={24} />{match.away}</span>
          </Link>
        </li>;
      })}
    </ScrollRail>
  </section>;
}
