import Link from 'next/link';
import { ArrowUpRight, Bus, Mail, MapPin, Phone } from 'lucide-react';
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

/** Página de contacto: dos teléfonos, un correo y cómo llegar a Ibarreta. Nada más, a propósito. */
export function ContactPage({ groups }: { groups: TeamGroup[] }) {
  const [escolar, federado] = clubContact.areas;
  // El primer año de los alevines marca el corte entre los dos teléfonos.
  const cut = Number(groups.find(group => group.id === 'alevin')?.born.match(/\d{4}/)?.[0]) || null;
  const ways = [
    { ...federado, born: cut && `Nacidos en ${cut - 1} o antes` },
    { ...escolar, born: cut && `Nacidos en ${cut} o después` },
  ];

  return <div className={styles.page}>
    <header className={styles.intro}>
      <h1>Contacto</h1>
      <p>Atendemos {clubContact.hours.toLowerCase()}</p>
    </header>

    <div className={styles.ways}>
      {ways.map(way => <section key={way.name} aria-label={way.name}>
        <h2>{way.name}</h2>
        <a className={styles.main} href={way.href}>{way.label}</a>
        <p>{way.who}{way.born && <><br />{way.born}</>}</p>
        <div className={styles.action}>
          <a className={styles.call} href={way.href} aria-label={`Llamar a ${way.name.toLowerCase()}`}><Phone size={17} aria-hidden />Llamar</a>
          <CopyButton value={way.label} label={`el teléfono de ${way.name.toLowerCase()}`} text="Copiar número" />
        </div>
      </section>)}
      <section aria-label="Correo">
        <h2>Correo</h2>
        <a className={`${styles.main} ${styles.email}`} href={`mailto:${clubContact.email}`}>{clubContact.email}</a>
        <p>Inscripciones, cuotas, patrocinio<br />y cualquier otra consulta</p>
        <div><a className={styles.call} href={`mailto:${clubContact.email}`}><Mail size={17} aria-hidden />Escribir</a></div>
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

    <footer className={styles.end}>
      <ul aria-label="Otros enlaces">
        <li><Link href="/servicios#socios">Hazte socio</Link></li>
        <li><Link href="/mi-club/fisio">Cita con el fisio</Link></li>
        <li><a href={clubContact.form}>Protección del menor</a></li>
        {socials.map(({ name, url }) => <li key={name}><a href={url}>{name}</a></li>)}
      </ul>
      <p>Inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a>, n.º CD0000434</p>
    </footer>
  </div>;
}
