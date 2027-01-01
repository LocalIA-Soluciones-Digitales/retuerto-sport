import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Bus, CalendarHeart, Footprints, Handshake, IdCard, MapPin, ShieldCheck, UserPlus, Trophy, type LucideIcon } from 'lucide-react';
import { clubContact, mapsUrl } from '../lib/club-info';
import type { TeamGroup } from '../lib/team-groups';
import { socials } from './club-bar';
import { ContactPhones } from './contact-phones';
import { CopyButton, WeekHours } from './contact-tools';
import styles from './contact-page.module.css';

/** Categorías que lleva el teléfono de fútbol escolar; el resto son de fútbol federado. */
const SCHOOL = ['alevin', 'benjamin'];
const mail = (subject: string) => `mailto:${clubContact.email}?subject=${encodeURIComponent(subject)}`;

const NEEDS: { Icon: LucideIcon; title: string; text: string; href: string }[] = [
  { Icon: IdCard, title: 'Hacerte socio', text: 'Cómo pedir el alta y el carnet', href: '/servicios#socios' },
  { Icon: CalendarHeart, title: 'Cita con el fisio', text: 'Resérvala desde Mi club', href: '/mi-club/fisio' },
  { Icon: Trophy, title: 'Saber cuándo juega', text: 'Próximo partido de tu equipo', href: '/club#familias' },
  { Icon: ShieldCheck, title: 'Protección del menor', text: 'Habla con el delegado de forma confidencial', href: clubContact.form },
];

/** Las dos peticiones que más le importan al club, con foto. */
const FEATURED = [
  { Icon: Footprints, title: 'Jugar en el Retuerto', text: 'Cuéntanos el año de nacimiento y te decimos plazas y categoría.', label: 'Preguntar por plazas', href: mail('Quiero jugar en el Retuerto'), photo: '/fotos/regate.webp' },
  { Icon: Handshake, title: 'Patrocinar al club', text: 'Tu marca en Ibarreta cada fin de semana y en esta web.', label: 'Hablar de patrocinio', href: mail('Patrocinio SD Retuerto Sport'), photo: '/fotos/celebracion.webp' },
];

/** Asuntos habituales del correo. */
const TOPICS = ['Inscripciones', 'Cuotas y pagos', 'Documentación', 'Equipación', 'Otra consulta'];

const SPOT = '43.28498,-2.99959';
const ROUTES = [
  { name: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${SPOT}` },
  { name: 'Apple Maps', href: `https://maps.apple.com/?daddr=${SPOT}` },
  { name: 'Waze', href: `https://waze.com/ul?ll=${SPOT}&navigate=yes` },
];

/** Página de contacto: a quién llamar según la categoría, qué se puede resolver y cómo llegar a Ibarreta. */
export function ContactPage({ photo, groups }: { photo: string; groups: TeamGroup[] }) {
  const [escolar, federado] = clubContact.areas;
  const category = ({ category, born }: TeamGroup) => {
    const years = born.match(/\d{4}/g)?.map(Number) ?? [];
    return { name: category, from: years[0], to: years[1] };
  };
  const areas = [
    { ...federado, photo: '/fotos/dorsal-17.webp', list: groups.filter(group => !SCHOOL.includes(group.id)).map(category) },
    { ...escolar, photo: '/fotos/duelo.webp', list: [...groups.filter(group => SCHOOL.includes(group.id)).map(category), { name: 'Prebenjamines' }] },
  ];

  return <div className={styles.page}>
    <header className={styles.hero}>
      <Image src={photo} alt="" fill sizes="100vw" loading="eager" fetchPriority="high" />
      <div className={styles.heroText}>
        <h1>Habla <em>con el club</em></h1>
        <p>Busca el año de nacimiento del jugador y llama al teléfono de su categoría.</p>
      </div>
      <WeekHours />
    </header>

    <div className={styles.stage}>
      <ContactPhones areas={areas} />
      <section className={styles.mail} aria-labelledby="t-correo">
        <div className={styles.write}>
          <h2 id="t-correo">¿Prefieres escribir?</h2>
          <p className={styles.address}><a href={`mailto:${clubContact.email}`}>{clubContact.email}</a><CopyButton value={clubContact.email} label="el correo" /></p>
          <p>Elige el tema y el correo se abre con el asunto puesto.</p>
          <ul>{TOPICS.map(topic => <li key={topic}><a href={mail(topic)}>{topic}<ArrowUpRight size={15} aria-hidden /></a></li>)}</ul>
        </div>
        <div className={styles.card} data-reveal>
          <header><Image src="/escudo-retuerto.png" alt="" width={56} height={56} /><div><h2>SD Retuerto Sport</h2><p>Ficha de contacto para tu móvil</p></div></header>
          <dl>
            {clubContact.areas.map(area => <div key={area.name}><dt>{area.name}</dt><dd>{area.label}</dd></div>)}
            <div><dt>Horario</dt><dd>L a V, 18:00 – 20:00</dd></div>
            <div><dt>Campo</dt><dd>Jose Vara Kalea, 2</dd></div>
          </dl>
          <a className={styles.call} href="/contacto.vcf" download="retuerto-sport.vcf"><UserPlus size={18} aria-hidden />Guardar en mis contactos</a>
        </div>
      </section>
    </div>

    <section className={styles.needs} aria-labelledby="t-necesitas">
      <header><h2 id="t-necesitas">¿Qué <em>necesitas?</em></h2><p>Gestiones habituales, sin tener que llamar.</p></header>
      <div className={styles.featured}>{FEATURED.map(({ Icon, title, text, label, href, photo }) => <a key={title} href={href} data-reveal>
        <div className={styles.shot}><Image src={photo} alt="" fill sizes="(min-width: 700px) 50vw, 100vw" /></div>
        <i className={styles.badge}><Icon size={22} strokeWidth={1.8} aria-hidden /></i>
        <h3>{title}</h3><p>{text}</p><span>{label} <ArrowUpRight size={18} aria-hidden /></span>
      </a>)}</div>
      <ul>{NEEDS.map(({ Icon, title, text, href }) => {
        const inside = <><i className={styles.badge}><Icon size={22} strokeWidth={1.8} aria-hidden /></i><span><b>{title}</b><small>{text}</small></span>{href.startsWith('/') ? <ArrowRight size={20} aria-hidden /> : <ArrowUpRight size={20} aria-hidden />}</>;
        return <li key={title} data-reveal>{href.startsWith('/') ? <Link href={href}>{inside}</Link> : <a href={href}>{inside}</a>}</li>;
      })}</ul>
    </section>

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

    <footer className={styles.end}>
      <ul aria-label="Redes sociales">{socials.map(({ name, url, Icon }) => <li key={name}><a href={url}><Icon size={20} aria-hidden />{name}</a></li>)}</ul>
      <p>Entidad inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a> con el número CD0000434.</p>
    </footer>
  </div>;
}
