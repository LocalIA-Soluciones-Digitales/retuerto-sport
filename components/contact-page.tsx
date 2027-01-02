import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Bus, CalendarHeart, Clock, Handshake, IdCard, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { crest } from '../lib/branding';
import { clubContact, mapsUrl } from '../lib/club-info';
import type { TeamGroup } from '../lib/team-groups';
import { socials } from './club-bar';
import { CopyButton } from './contact-tools';
import styles from './contact-page.module.css';

const SPOT = '43.28498,-2.99959';
const ROUTES = [
  { name: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${SPOT}` },
  { name: 'Apple Maps', href: `https://maps.apple.com/?daddr=${SPOT}` },
  { name: 'Waze', href: `https://waze.com/ul?ll=${SPOT}&navigate=yes` },
];

const LINKS = [
  { Icon: IdCard, title: 'Hazte socio', text: 'Cómo pedir el alta y el carnet', href: '/servicios#socios' },
  { Icon: CalendarHeart, title: 'Cita con el fisio', text: 'Se reserva desde Mi club', href: '/mi-club/fisio' },
  { Icon: Handshake, title: 'Patrocina al club', text: 'Escríbenos y te contamos', href: `mailto:${clubContact.email}?subject=${encodeURIComponent('Patrocinio SD Retuerto Sport')}` },
  { Icon: ShieldCheck, title: 'Protección del menor', text: 'Contacto confidencial con el delegado', href: clubContact.form },
];

/** Página de contacto: dos teléfonos, un correo y cómo llegar a Ibarreta, con las gestiones habituales al final. */
export function ContactPage({ photo, groups }: { photo: string; groups: TeamGroup[] }) {
  const [escolar, federado] = clubContact.areas;
  // El primer año de los alevines marca el corte entre los dos teléfonos.
  const cut = Number(groups.find(group => group.id === 'alevin')?.born.match(/\d{4}/)?.[0]) || null;
  const ways = [
    { ...federado, shot: '/fotos/jugadores.webp', at: '60% 42%', born: cut && `${cut - 1} o antes` },
    { ...escolar, shot: '/fotos/capitan.webp', at: '50% 46%', born: cut && `${cut} o después` },
  ];

  return <div className={styles.page}>
    <header className={styles.intro}>
      <div className={styles.photo}><Image src={photo} alt="" fill sizes="(min-width: 900px) 65vw, 100vw" loading="eager" fetchPriority="high" /></div>
      <h1>Contacto</h1>
      <p>Llama al teléfono de la categoría del jugador o escríbenos.</p>
      <p className={styles.hours}><Clock size={18} aria-hidden />{clubContact.hours}</p>
    </header>

    <div className={styles.ways}>
      {ways.map(way => <section key={way.name} aria-label={way.name}>
        <header><span className={styles.shot}><Image src={way.shot} alt="" fill sizes="(min-width: 900px) 1px, 50vw" style={{ objectPosition: way.at }} /></span><i><Phone size={20} aria-hidden /></i><h2>{way.name}</h2></header>
        <a className={styles.main} href={way.href}>{way.label}</a>
        <p>{way.born && <b><small>Nacidos en </small>{way.born}</b>}{way.who}</p>
        <div className={styles.action}>
          <a className={styles.call} href={way.href} aria-label={`Llamar a ${way.name.toLowerCase()}`}><Phone size={17} aria-hidden />Llamar</a>
          <CopyButton value={way.label} label={`el teléfono de ${way.name.toLowerCase()}`} />
        </div>
      </section>)}
      <section className={styles.mail} aria-label="Correo">
        {crest && <span className={styles.shot}><Image src={crest.src} alt="" fill sizes="210px" /></span>}
        <header><i><Mail size={20} aria-hidden /></i><h2>Correo</h2></header>
        <a className={`${styles.main} ${styles.email}`} href={`mailto:${clubContact.email}`}>{clubContact.email}</a>
        <p><b>Para todo lo demás</b>Inscripciones, cuotas y documentación</p>
        <div className={styles.action}>
          <a className={styles.call} href={`mailto:${clubContact.email}`}><Mail size={17} aria-hidden /><span>Escribir</span></a>
          <CopyButton value={clubContact.email} label="el correo" />
        </div>
      </section>
    </div>

    <section id="mapa" className={styles.map} aria-labelledby="t-mapa">
      <div className={styles.plan}>
        <div className={styles.sheet}>
          {/* eslint-disable-next-line @next/next/no-img-element -- plano SVG propio, con el campo en el centro */}
          <img src="/plano-ibarreta.svg" alt="Plano de Retuerto con el campo de Ibarreta entre la calle Retuerto y el río Castaños" width={1400} height={820} loading="lazy" decoding="async" />
        </div>
        <a className={styles.pin} href={mapsUrl} aria-label="Abrir Ibarreta en Google Maps"><MapPin size={26} aria-hidden /></a>
        <small>Datos del plano © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></small>
      </div>
      <div className={styles.place}>
        <h2 id="t-mapa">Campo de <em>Ibarreta</em></h2>
        <address>Jose Vara Kalea, 2<br />48903 Barakaldo, Bizkaia</address>
        <p><Bus size={20} aria-hidden />Parada de autobús Retuerto 28, a unos 200 metros</p>
        <div className={styles.routes}><h3>Cómo llegar con</h3>
          <ul>{ROUTES.map(route => <li key={route.name}><a href={route.href}>{route.name}<ArrowUpRight size={16} aria-hidden /></a></li>)}</ul></div>
        <CopyButton value="Campo de Ibarreta, Jose Vara Kalea 2, 48903 Barakaldo" label="la dirección" text="Copiar dirección" />
      </div>
    </section>

    <ul className={styles.links} aria-label="Otras gestiones">{LINKS.map(({ Icon, title, text, href }) => {
      const inside = <><Icon size={22} strokeWidth={1.8} aria-hidden /><span><b>{title}</b>{text}</span><ArrowRight size={17} aria-hidden /></>;
      return <li key={title}>{href.startsWith('/') ? <Link href={href}>{inside}</Link> : <a href={href}>{inside}</a>}</li>;
    })}</ul>

    <footer className={styles.end}>
      <ul aria-label="Redes sociales">{socials.map(({ name, url, Icon }) => <li key={name}><a href={url}><Icon size={18} aria-hidden />{name}</a></li>)}</ul>
      <p>Inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a>, n.º CD0000434</p>
    </footer>
  </div>;
}
