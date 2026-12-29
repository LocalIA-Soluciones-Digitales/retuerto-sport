import Link from 'next/link';
import { ArrowUpRight, ChevronRight, Facebook, Instagram, MapPin, Phone, Twitter } from 'lucide-react';
import { Crest } from './players';
import data from '../content/patrocinadores.json';
import styles from './club-bar.module.css';

export const socials = [
  { name: 'Instagram', url: 'https://www.instagram.com/sdretuertosport/', Icon: Instagram },
  { name: 'Facebook', url: 'https://www.facebook.com/pages/category/Amateur-Sports-Team/SD-Retuerto-Sport-111348787135020/', Icon: Facebook },
  { name: 'X', url: 'https://x.com/SDRetuertoSport', Icon: Twitter },
];

/** Próximo partido del primer equipo para la franja superior. */
export interface TopBarMatch { href: string; home: string; away: string; clubSide: 'home' | 'away'; when: string; competition?: string }

/** Franja fina sobre la cabecera, como en los clubes profesionales: próximo partido, accesos y redes. */
export function TopBar({ next }: { next?: TopBarMatch }) {
  return <div className={styles.topbar}>
    <div className={styles.topInner}>
      {next
        ? <Link href={next.href} className={styles.ticker}>
          <span className={styles.tickerLabel}>Próximo partido</span>
          <span className={styles.tickerMatch}>
            <Crest name={next.home} club={next.clubSide === 'home'} size={18} /><b>{next.home}</b>
            <i>vs</i>
            <b>{next.away}</b><Crest name={next.away} club={next.clubSide === 'away'} size={18} />
          </span>
          <span className={styles.tickerWhen}>{next.when}{next.competition ? ` · ${next.competition}` : ''}</span>
          <ChevronRight size={14} aria-hidden className={styles.tickerArrow} />
        </Link>
        : <span className={styles.place}><MapPin size={13} aria-hidden /> Campo de Ibarreta · Barakaldo</span>}
      <nav className={styles.quick} aria-label="Accesos rápidos">
        <Link href="/servicios#socios">Hazte socio</Link>
        <Link href="/club#familias">Familias</Link>
        <Link href="/club#contacto">Contacto</Link>
        <a href="tel:+34665710582" className={styles.phone}><Phone size={13} aria-hidden /> 665 71 05 82</a>
      </nav>
      <span className={styles.socials}>{socials.map(({ name, url, Icon }) =>
        <a key={name} href={url} aria-label={name} title={name} target="_blank" rel="noopener noreferrer"><Icon size={14} aria-hidden /></a>)}</span>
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
