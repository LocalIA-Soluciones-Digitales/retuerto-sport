import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Bus, CalendarHeart, Footprints, Handshake, IdCard, Mail, MapPin, Phone, ShieldCheck, Trophy, type LucideIcon } from 'lucide-react';
import { clubContact, mapsUrl } from '../lib/club-info';
import type { TeamGroup } from '../lib/team-groups';
import { socials } from './club-bar';
import { CopyButton, WeekHours } from './contact-tools';
import styles from './contact-page.module.css';

/** Categorías que lleva el teléfono de fútbol escolar; el resto son de fútbol federado. */
const SCHOOL = ['alevin', 'benjamin'];
const mail = (subject: string) => `mailto:${clubContact.email}?subject=${encodeURIComponent(subject)}`;

const NEEDS: { Icon: LucideIcon; title: string; text: string; href: string }[] = [
  { Icon: Footprints, title: 'Jugar en el Retuerto', text: 'Pregunta por plazas y categorías', href: mail('Quiero jugar en el Retuerto') },
  { Icon: IdCard, title: 'Hacerte socio', text: 'Cómo pedir el alta y el carnet', href: '/servicios#socios' },
  { Icon: CalendarHeart, title: 'Cita con el fisio', text: 'Resérvala desde Mi club', href: '/mi-club/fisio' },
  { Icon: Trophy, title: 'Saber cuándo juega', text: 'Próximo partido de tu equipo', href: '/club#familias' },
  { Icon: Handshake, title: 'Patrocinar al club', text: 'Tu empresa, con el Retuerto', href: mail('Patrocinio SD Retuerto Sport') },
  { Icon: ShieldCheck, title: 'Protección del menor', text: 'Habla con el delegado de forma confidencial', href: clubContact.form },
];

/** Página de contacto: a quién llamar según la categoría, qué se puede resolver y cómo llegar a Ibarreta. */
export function ContactPage({ photo, groups }: { photo: string; groups: TeamGroup[] }) {
  const [escolar, federado] = clubContact.areas;
  const category = ({ category, born }: TeamGroup) => ({ name: category, born });
  const areas = [
    { ...federado, list: groups.filter(group => !SCHOOL.includes(group.id)).map(category) },
    { ...escolar, list: [...groups.filter(group => SCHOOL.includes(group.id)).map(category), { name: 'Prebenjamines', born: 'Los más pequeños' }] },
  ];

  return <div className={styles.page}>
    <header className={styles.hero}>
      <Image src={photo} alt="" fill sizes="100vw" loading="eager" fetchPriority="high" />
      <div className={styles.heroText}>
        <h1>Habla <em>con el club</em></h1>
        <p>Dos teléfonos, un correo y una casa: Ibarreta.</p>
      </div>
      <WeekHours />
    </header>

    <section className={styles.phones} aria-label="Teléfonos">
      {areas.map(area => <article key={area.name}>
        <h2>{area.name}</h2>
        <ul>{area.list.map(item => <li key={item.name}><b>{item.name}</b><span>{item.born}</span></li>)}</ul>
        <a className={styles.number} href={area.href}>{area.label}</a>
        <div className={styles.actions}>
          <a className={styles.call} href={area.href} aria-label={`Llamar a ${area.name.toLowerCase()}`}><Phone size={18} aria-hidden />Llamar</a>
          <CopyButton value={area.label} label={`el teléfono de ${area.name.toLowerCase()}`} />
        </div>
      </article>)}
    </section>

    <section className={styles.mail} aria-labelledby="t-correo">
      <div><h2 id="t-correo">¿Prefieres escribir?</h2><a href={`mailto:${clubContact.email}`}>{clubContact.email}</a></div>
      <div className={styles.actions}>
        <a className={styles.call} href={`mailto:${clubContact.email}`}><Mail size={18} aria-hidden />Escribir</a>
        <CopyButton value={clubContact.email} label="el correo" />
      </div>
    </section>

    <section className={styles.needs} aria-labelledby="t-necesitas">
      <h2 id="t-necesitas">¿Qué <em>necesitas?</em></h2>
      <ul>{NEEDS.map(({ Icon, title, text, href }) => {
        const inside = <><Icon size={30} strokeWidth={1.7} aria-hidden /><span><b>{title}</b><small>{text}</small></span>{href.startsWith('/') ? <ArrowRight size={20} aria-hidden /> : <ArrowUpRight size={20} aria-hidden />}</>;
        return <li key={title} data-reveal>{href.startsWith('/') ? <Link href={href}>{inside}</Link> : <a href={href}>{inside}</a>}</li>;
      })}</ul>
    </section>

    <section id="mapa" className={styles.map} aria-labelledby="t-mapa">
      <div className={styles.plan}>
        {/* eslint-disable-next-line @next/next/no-img-element -- plano SVG propio, con el campo en el centro */}
        <img src="/plano-ibarreta.svg" alt="Plano de Retuerto con el campo de Ibarreta entre la calle Retuerto y el río Castaños" width={1400} height={820} loading="lazy" decoding="async" />
        <a className={styles.pin} href={mapsUrl} aria-label="Abrir Ibarreta en Google Maps"><MapPin size={26} aria-hidden /></a>
        <small>Datos del plano © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></small>
      </div>
      <div className={styles.place}>
        <h2 id="t-mapa">Campo de <em>Ibarreta</em></h2>
        <address>Jose Vara Kalea, 2<br />48903 Barakaldo, Bizkaia</address>
        <p><Bus size={20} aria-hidden />Parada de autobús Retuerto 28, a unos 200 metros</p>
        <a className={styles.call} href={mapsUrl}><MapPin size={18} aria-hidden />Cómo llegar</a>
      </div>
    </section>

    <footer className={styles.end}>
      <ul aria-label="Redes sociales">{socials.map(({ name, url, Icon }) => <li key={name}><a href={url}><Icon size={20} aria-hidden />{name}</a></li>)}</ul>
      <p>Entidad inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a> con el número CD0000434.</p>
    </footer>
  </div>;
}
