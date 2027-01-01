import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Bus, CalendarHeart, Mail, MapPin, Phone, ShieldCheck, UserPlus } from 'lucide-react';
import { clubContact, mapsUrl } from '../lib/club-info';
import type { TeamGroup } from '../lib/team-groups';
import { socials } from './club-bar';
import { CopyButton, WeekHours } from './contact-tools';
import styles from './contact-page.module.css';

/** Categorías que lleva el teléfono de fútbol escolar; el resto son de fútbol federado. */
const SCHOOL = ['alevin', 'benjamin'];
const mail = (subject: string) => `mailto:${clubContact.email}?subject=${encodeURIComponent(subject)}`;

/** Asuntos habituales del correo. */
const TOPICS = ['Inscripciones', 'Cuotas y pagos', 'Documentación', 'Otra consulta'];

const SPOT = '43.28498,-2.99959';
const ROUTES = [
  { name: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${SPOT}` },
  { name: 'Apple Maps', href: `https://maps.apple.com/?daddr=${SPOT}` },
  { name: 'Waze', href: `https://waze.com/ul?ll=${SPOT}&navigate=yes` },
];

const TILES = [
  { tag: 'Cantera', title: 'Jugar en el Retuerto', label: 'Preguntar por plazas', href: mail('Quiero jugar en el Retuerto'), photo: 'regate' },
  { tag: 'Club', title: 'Hazte socio', label: 'Cómo pedirlo', href: '/servicios#socios', photo: 'dorsal-17' },
  { tag: 'Familias', title: '¿Cuándo juega?', label: 'Ver su próximo partido', href: '/club#familias', photo: 'duelo' },
  { tag: 'Empresas', title: 'Patrocina al club', label: 'Escribir al club', href: mail('Patrocinio SD Retuerto Sport'), photo: 'celebracion' },
];

/** Página de contacto, con el mismo lenguaje que Partidos y Equipos: cabecera roja y tarjetas claras. */
export function ContactPage({ groups }: { groups: TeamGroup[] }) {
  const [escolar, federado] = clubContact.areas;
  const row = ({ id, category, born, color }: TeamGroup) => ({ id, category, born, color });
  const areas = [
    { ...federado, list: groups.filter(group => !SCHOOL.includes(group.id)).map(row) },
    { ...escolar, list: [...groups.filter(group => SCHOOL.includes(group.id)).map(row), { id: 'prebenjamin', category: 'Prebenjamines', born: 'Los más pequeños', color: '#b7791f' }] },
  ];

  return <div className={styles.page}>
    <header className={styles.intro}>
      <div><h1>Contacto</h1><p>Busca la categoría del jugador y llama a su teléfono. Para lo demás, escríbenos.</p></div>
      <WeekHours />
    </header>

    <div className={styles.cards}>
      {areas.map(area => <section key={area.name} className={styles.card} aria-label={area.name}>
        <header><h2>{area.name}</h2><a href={area.href}>{area.label}</a></header>
        <div className={styles.actions}>
          <a className={styles.btn} href={area.href} aria-label={`Llamar a ${area.name.toLowerCase()}`}><Phone size={17} aria-hidden />Llamar</a>
          <CopyButton value={area.label} label={`el teléfono de ${area.name.toLowerCase()}`} />
        </div>
        <ul>{area.list.map(item => <li key={item.id} style={{ '--cat': item.color } as React.CSSProperties}><b>{item.category}</b><span>{item.born}</span></li>)}</ul>
      </section>)}
      <section className={`${styles.card} ${styles.mail}`} aria-label="Correo">
        <header><h2>Correo</h2><a href={`mailto:${clubContact.email}`}>{clubContact.email}</a></header>
        <div className={styles.actions}>
          <a className={styles.btn} href={`mailto:${clubContact.email}`}><Mail size={17} aria-hidden />Escribir</a>
          <CopyButton value={clubContact.email} label="el correo" />
        </div>
        <ul>{TOPICS.map(topic => <li key={topic}><a href={mail(topic)}><b>{topic}</b><ArrowUpRight size={16} aria-hidden /></a></li>)}</ul>
      </section>
    </div>

    <p className={styles.save}><UserPlus size={19} aria-hidden /><span>¿Nos llamas a menudo? <a href="/contacto.vcf" download="retuerto-sport.vcf">Guarda el contacto del club en tu móvil</a>, con los dos teléfonos, el correo y la dirección.</span></p>

    <section id="mapa" className={styles.block} aria-labelledby="t-mapa">
      <header className={styles.heading}><h2 id="t-mapa">Cómo llegar</h2><p>Campo de Ibarreta</p></header>
      <div className={styles.map}>
        <div className={styles.plan}>
          <div className={styles.sheet}>
            {/* eslint-disable-next-line @next/next/no-img-element -- plano SVG propio, con el campo en el centro */}
            <img src="/plano-ibarreta.svg" alt="Plano de Retuerto con el campo de Ibarreta entre la calle Retuerto y el río Castaños" width={1400} height={820} loading="lazy" decoding="async" />
            <a className={styles.pin} href={mapsUrl} aria-label="Abrir Ibarreta en Google Maps"><MapPin size={22} aria-hidden /></a>
          </div>
          <small>Datos del plano © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></small>
        </div>
        <div className={styles.place}>
          <address><b>Jose Vara Kalea, 2</b>48903 Barakaldo, Bizkaia</address>
          <p><Bus size={18} aria-hidden />Parada de autobús Retuerto 28, a unos 200 metros</p>
          <ul aria-label="Abrir la ruta en">{ROUTES.map(route => <li key={route.name}><a href={route.href}>{route.name}<ArrowUpRight size={16} aria-hidden /></a></li>)}</ul>
          <CopyButton value="Campo de Ibarreta, Jose Vara Kalea 2, 48903 Barakaldo" label="la dirección" text="Copiar dirección" />
        </div>
      </div>
    </section>

    <section className={styles.block} aria-labelledby="t-gestiones">
      <header className={styles.heading}><h2 id="t-gestiones">Otras gestiones</h2><p>Sin tener que llamar</p></header>
      <ul className={styles.tiles}>{TILES.map(({ tag, title, label, href, photo }) => {
        const inside = <><Image src={`/fotos/${photo}.webp`} alt="" fill sizes="(min-width: 1000px) 24vw, 50vw" /><i>{tag}</i><b>{title}</b><span>{label}<ArrowRight size={15} aria-hidden /></span></>;
        return <li key={title} data-reveal>{href.startsWith('/') ? <Link href={href}>{inside}</Link> : <a href={href}>{inside}</a>}</li>;
      })}</ul>
      <ul className={styles.rows}>
        <li><Link href="/mi-club/fisio"><CalendarHeart size={22} aria-hidden /><span><b>Cita con el fisio</b>Se reserva desde Mi club</span><ArrowRight size={18} aria-hidden /></Link></li>
        <li><a href={clubContact.form}><ShieldCheck size={22} aria-hidden /><span><b>Protección del menor</b>Habla con el delegado de forma confidencial</span><ArrowUpRight size={18} aria-hidden /></a></li>
      </ul>
    </section>

    <footer className={styles.end}>
      <ul aria-label="Redes sociales">{socials.map(({ name, url, Icon }) => <li key={name}><a href={url}><Icon size={19} aria-hidden />{name}</a></li>)}</ul>
      <p>Entidad inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a> con el número CD0000434.</p>
    </footer>
  </div>;
}
