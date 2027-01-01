import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { alumni, clubContact, coordinacion, directiva, FOUNDED, mapsUrl, milestones } from '../lib/club-info';
import { dateLabel } from '../lib/dates';
import { matchUrl } from '../lib/match-detail';
import type { Match } from '../lib/models';
import type { TeamGroup } from '../lib/team-groups';
import type { TeamRow } from '../lib/team-rows';
import { socials } from './club-bar';
import { ClubNav } from './club-nav';
import { ClubTimeline } from './club-timeline';
import { FamilyTeam } from './family-team';
import { CountUp } from './live';
import styles from './club-page.module.css';

const SECTIONS = [['historia', 'Historia'], ['cantera', 'Cantera'], ['ibarreta', 'Ibarreta'], ['directiva', 'Directiva'], ['familias', 'Contacto']] as const;

const when = (match: Match) => !match.date ? 'Fecha por confirmar'
  : dateLabel(match.date, { weekday: 'long', day: 'numeric', month: 'long' }) + (match.timeTbd ? ' · hora por confirmar' : ` · ${dateLabel(match.date, { hour: '2-digit', minute: '2-digit' })}`);

/** Página «El club»: quiénes somos, de dónde venimos y cómo hablar con nosotros. */
export function ClubPage({ photo, groups, rows }: { photo: string; groups: TeamGroup[]; rows: TeamRow[] }) {
  const teamCount = rows.length;
  const facts = [
    { value: new Date().getFullYear() - FOUNDED, label: 'años de historia' },
    { value: teamCount, label: 'equipos esta temporada' },
    { value: 2, label: 'ascensos a Tercera' },
  ];
  // De abajo arriba: del benjamín al primer equipo.
  const ladder = [...groups].reverse();
  const matches = rows.flatMap(({ team, next }) => next ? [{
    teamId: team.id, home: next.home, away: next.away, clubSide: next.clubSide, when: when(next),
    venue: next.venue === 'Por confirmar' ? '' : next.venue, href: matchUrl(next),
  }] : []);

  return <div className={styles.page}>
    <header className={styles.hero}>
      <div className={styles.heroText}>
        <p>Desde {FOUNDED} · Barakaldo, Bizkaia</p>
        <h1>Un siglo de fútbol <em>en Retuerto</em></h1>
        <dl>{facts.map(fact => <div key={fact.label}><dd><CountUp value={fact.value} /></dd><dt>{fact.label}</dt></div>)}</dl>
      </div>
      <div className={styles.heroPhoto}><Image src="/fotos/celebracion.webp" alt="Jugadores del Retuerto chocando las manos" fill sizes="(min-width: 900px) 58vw, 100vw" loading="eager" fetchPriority="high" /></div>
    </header>

    <ClubNav items={SECTIONS} />

    <section id="historia" className={styles.section} aria-labelledby="t-historia">
      <ClubTimeline items={milestones}><h2 id="t-historia">Del barrio a <em>Tercera División</em></h2></ClubTimeline>
    </section>

    <section id="cantera" className={`${styles.section} ${styles.dark}`} aria-labelledby="t-cantera">
      <header><h2 id="t-cantera">De benjamines <em>a aficionados</em></h2>
        <p>{teamCount} equipos federados. Pulsa una categoría para ver los suyos.</p></header>
      <ol className={styles.ladder} data-animate-chart>{ladder.map((group, index) => <li key={group.id} style={{ '--cat': group.color, '--step': index } as React.CSSProperties}>
        <Link href={`/equipos#${group.id}`}>
          <strong>{group.category}</strong>
          <span>{group.age}</span>
          <small>{group.teams.length} {group.teams.length === 1 ? 'equipo' : 'equipos'}</small>
          <ArrowRight size={18} aria-hidden />
        </Link>
      </li>)}</ol>
      <div className={styles.alumni}>
        <h3>Salieron de aquí</h3>
        <ul>{alumni.map(item => <li key={item.name} data-reveal><b>{item.name}</b><p>{item.text}</p></li>)}</ul>
      </div>
    </section>

    <section id="ibarreta" className={styles.section} aria-labelledby="t-ibarreta">
      <div className={styles.venue}>
        <div className={styles.venuePhoto}><Image src={photo} alt="Grada de Ibarreta durante un partido nocturno" fill sizes="(min-width: 900px) 60vw, 100vw" /></div>
        <div className={styles.venueText}>
          <h2 id="t-ibarreta">Ibarreta, <em>nuestra casa</em></h2>
          <Pitch />
          <dl>
            <div><dt>Aforo</dt><dd><CountUp value={822} /></dd></div>
            <div><dt>Medidas</dt><dd>98 × 58 <i>m</i></dd></div>
            <div><dt>Superficie</dt><dd>Césped artificial</dd></div>
          </dl>
          <div className={styles.venueFoot}>
            <address>Jose Vara Kalea, 2<br />48903 Barakaldo</address>
            <a className={styles.cta} href={mapsUrl}><MapPin size={18} aria-hidden />Cómo llegar</a>
          </div>
        </div>
      </div>
    </section>

    <section id="directiva" className={styles.section} aria-labelledby="t-directiva">
      <header><h2 id="t-directiva">Quién <em>es quién</em></h2>
        <p>La junta gobierna el club y la coordinación deportiva organiza los equipos.</p></header>
      <h3 className={styles.groupTitle}>Junta directiva</h3>
      <ul className={styles.people}>{directiva.map(person => <li key={person.name} data-reveal>
        <span>{person.photo && <Image src={`/directiva/${person.photo}.webp`} alt="" width={480} height={600} sizes="(min-width: 900px) 16vw, 32vw" />}</span>
        <b>{person.name}</b><small>{person.role}</small>
      </li>)}</ul>
      <h3 id="organigrama" className={styles.groupTitle}>Coordinación deportiva</h3>
      <ul className={styles.staff}>{coordinacion.map(person => <li key={person.name}><b>{person.name}</b><small>{person.role}</small></li>)}</ul>
    </section>

    <section id="familias" className={styles.section} aria-labelledby="t-familias">
      <header><h2 id="t-familias">Familias <em>y contacto</em></h2>
        <p>Los pagos, la lotería y las citas con el fisio están en <Link href="/mi-club">Mi club</Link>.</p></header>
      <div className={styles.talk}>
        <FamilyTeam groups={groups} matches={matches} />
        <div id="contacto" className={styles.contact}>
          <h3>Habla con el club</h3>
          <p>{clubContact.hours}. Para apuntarse, preguntar por plazas o cualquier duda.</p>
          <ul>
            {clubContact.areas.map(area => <li key={area.name}><a href={area.href}><Phone size={20} aria-hidden /><span><b>{area.label}</b><small>{area.name}: {area.who.toLowerCase()}</small></span></a></li>)}
            <li><a href={`mailto:${clubContact.email}`}><Mail size={20} aria-hidden /><span><b>{clubContact.email}</b><small>Correo del club</small></span></a></li>
          </ul>
          <p className={styles.minor}><b>Protección del menor.</b> El club tiene un delegado al que familias y jugadores pueden dirigirse de forma confidencial. <a href={clubContact.form}>Escribir desde la web del club <ArrowUpRight size={14} aria-hidden /></a></p>
          <div className={styles.contactFoot}>
            <Link className={styles.cta} href="/servicios#socios">Hazte socio <ArrowRight size={18} aria-hidden /></Link>
            {socials.map(({ name, url, Icon }) => <a key={name} href={url} aria-label={name} title={name}><Icon size={20} aria-hidden /></a>)}
          </div>
        </div>
      </div>
      <p className={styles.registry}>Entidad inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a> con el número CD0000434.</p>
    </section>
  </div>;
}

/** El campo a escala: 1 unidad = 1 metro (98 × 58), con las áreas y el círculo reglamentarios. Las porterías sobresalen del recuadro. */
function Pitch() {
  return <svg className={styles.pitch} viewBox="0 0 98 58" role="img" aria-label="Terreno de juego de 98 por 58 metros" data-animate-chart>
    <g className={styles.grass}>{[0, 2, 4, 6].map(band => <rect key={band} x={band * 14} y="0" width="14" height="58" />)}</g>
    <g className={styles.lines}>
      <rect x="0" y="0" width="98" height="58" pathLength={1} />
      <path d="M49 0V58" pathLength={1} />
      <circle cx="49" cy="29" r="9.15" pathLength={1} />
      <path d="M0 8.85H16.5V49.15H0" pathLength={1} /><path d="M0 19.85H5.5V38.15H0" pathLength={1} />
      <path d="M98 8.85H81.5V49.15H98" pathLength={1} /><path d="M98 19.85H92.5V38.15H98" pathLength={1} />
      <path d="M16.5 21.69A9.15 9.15 0 0 1 16.5 36.31" pathLength={1} /><path d="M81.5 21.69A9.15 9.15 0 0 0 81.5 36.31" pathLength={1} />
      <path d="M0 25.34H-2V32.66H0" pathLength={1} /><path d="M98 25.34H100V32.66H98" pathLength={1} />
      <path d="M1 0A1 1 0 0 1 0 1" pathLength={1} /><path d="M97 0A1 1 0 0 0 98 1" pathLength={1} />
      <path d="M0 57A1 1 0 0 1 1 58" pathLength={1} /><path d="M98 57A1 1 0 0 0 97 58" pathLength={1} />
    </g>
    <g className={styles.spots}><circle cx="11" cy="29" r=".55" /><circle cx="49" cy="29" r=".55" /><circle cx="87" cy="29" r=".55" /></g>
  </svg>;
}
