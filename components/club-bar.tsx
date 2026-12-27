import { ArrowUpRight, Facebook, Instagram, MapPin, Phone, Twitter } from 'lucide-react';
import data from '../content/patrocinadores.json';
import styles from './club-bar.module.css';

export const socials = [
  { name: 'Instagram', url: 'https://www.instagram.com/sdretuertosport/', Icon: Instagram },
  { name: 'Facebook', url: 'https://www.facebook.com/pages/category/Amateur-Sports-Team/SD-Retuerto-Sport-111348787135020/', Icon: Facebook },
  { name: 'X', url: 'https://x.com/SDRetuertoSport', Icon: Twitter },
];

/** Franja fina sobre la cabecera: campo, teléfono y redes (solo en pantallas anchas). */
export function TopBar() {
  return <div className={styles.topbar}>
    <div className={styles.topInner}>
      <span><MapPin size={14} aria-hidden /> Campo de Ibarreta · Jose Vara Kalea, 2 · Barakaldo</span>
      <span className={styles.hours}>Atención de lunes a viernes, 18:00 – 20:00</span>
      <a href="tel:+34665710582"><Phone size={14} aria-hidden /> 665 71 05 82</a>
      <span className={styles.socials}>{socials.map(({ name, url, Icon }) =>
        <a key={name} href={url} aria-label={name} title={name}><Icon size={15} aria-hidden /></a>)}</span>
    </div>
  </div>;
}

interface Sponsor { name: string; url?: string; logo: string; group?: 'patrocinador' | 'colaborador' }
const sponsors = (data.sponsors as Sponsor[]).filter(item => item.name && item.logo);

/** Patrocinadores antes del pie. Sin patrocinadores cargados, invita a serlo. */
export function Sponsors() {
  if (!sponsors.length) return <section className={styles.sponsors} aria-label="Patrocinio">
    <div className={styles.sponsorInner}>
      <p className={styles.label}>Patrocinan y colaboran</p>
      <p className={styles.pitch}><strong>Tu empresa, con el Retuerto.</strong> Un siglo de fútbol en Barakaldo y {''}
        cientos de familias en Ibarreta cada fin de semana. Tu marca, en el campo y en esta web.</p>
      <a className={styles.cta} href="mailto:retuertosport@hotmail.com?subject=Patrocinio%20SD%20Retuerto%20Sport">Quiero patrocinar <ArrowUpRight size={16} aria-hidden /></a>
    </div>
  </section>;
  return <section className={styles.sponsors} aria-label="Patrocinadores">
    <div className={styles.sponsorInner}>
      <p className={styles.label}>Patrocinan y colaboran</p>
      <ul className={styles.logos}>{sponsors.map(sponsor => {
        // eslint-disable-next-line @next/next/no-img-element -- logos de terceros con tamaños variados
        const logo = <img src={sponsor.logo} alt={sponsor.name} loading="lazy" decoding="async" />;
        return <li key={sponsor.name}>{sponsor.url ? <a href={sponsor.url} title={sponsor.name} target="_blank" rel="noopener">{logo}</a> : logo}</li>;
      })}</ul>
      <a className={styles.more} href="mailto:retuertosport@hotmail.com?subject=Patrocinio%20SD%20Retuerto%20Sport">Patrocina al club <ArrowUpRight size={14} aria-hidden /></a>
    </div>
  </section>;
}

/** Llamada a seguir al club en Instagram. */
export function InstagramBand() {
  return <section className={styles.instagram}>
    <div className={styles.instaInner}>
      <Instagram size={34} aria-hidden />
      <div><p className={styles.instaTitle}>Síguenos en Instagram</p><p>Fotos de los partidos, convocatorias y todo lo que pasa en Ibarreta.</p></div>
      <a className={styles.instaCta} href="https://www.instagram.com/sdretuertosport/">@sdretuertosport <ArrowUpRight size={16} aria-hidden /></a>
    </div>
  </section>;
}
