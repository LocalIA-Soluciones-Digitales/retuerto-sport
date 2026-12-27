import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarHeart, Footprints, IdCard, KeyRound, PartyPopper, Shirt, Smartphone, Ticket, type LucideIcon } from 'lucide-react';
import type { IconoServicio, Servicio } from '../lib/servicios';
import styles from './services.module.css';

export const ICONOS: Record<IconoServicio, LucideIcon> = {
  fisio: CalendarHeart, loteria: Ticket, socio: IdCard, eventos: PartyPopper, tienda: Shirt, jugar: Footprints, app: Smartphone,
};

const esExterno = (href: string) => /^(https?:|mailto:|tel:)/.test(href);

function Accion({ href, label, principal }: { href: string; label: string; principal?: boolean }) {
  const clase = principal ? styles.btn : styles.btnSec;
  return esExterno(href)
    ? <a className={clase} href={href}>{label} <ArrowUpRight size={16} aria-hidden /></a>
    : <Link className={clase} href={href}>{label} <ArrowRight size={16} aria-hidden /></Link>;
}

/** Rejilla de servicios: portada y página /servicios. */
export function ServiceGrid({ servicios, compacta = false }: { servicios: Servicio[]; compacta?: boolean }) {
  return <ul className={compacta ? `${styles.grid} ${styles.compacta}` : styles.grid}>
    {servicios.map(s => {
      const Icon = ICONOS[s.icono];
      return <li key={s.slug}>
        <Link href={`/servicios/${s.slug}`} className={styles.card}>
          <Icon className={styles.cardIcon} size={26} aria-hidden />
          <span className={styles.cardTitle}>{s.titulo}</span>
          <span className={styles.cardText}>{s.resumen}</span>
          {s.conAcceso && !compacta && <span className={styles.tag}><KeyRound size={12} aria-hidden /> Con tu acceso a Mi club</span>}
        </Link>
      </li>;
    })}
  </ul>;
}

/** Página de un servicio: qué es, cómo funciona y botón para hacerlo. */
export function ServicePage({ servicio: s, otros }: { servicio: Servicio; otros: Servicio[] }) {
  const Icon = ICONOS[s.icono];
  return <div className={styles.page}>
    <header className={styles.hero}>
      <Icon className={styles.heroIcon} size={40} aria-hidden />
      <div>
        <p className={styles.kicker}><Link href="/servicios">Servicios</Link></p>
        <h1>{s.titulo}</h1>
        <p className={styles.intro}>{s.intro}</p>
        <div className={styles.actions}>
          <Accion href={s.cta.href} label={s.cta.label} principal />
          {s.otra && <Accion href={s.otra.href} label={s.otra.label} />}
        </div>
        {s.conAcceso && <p className={styles.acceso}><KeyRound size={15} aria-hidden /> Necesitas tu acceso a Mi club: entras con el email que diste al club, sin contraseñas.</p>}
      </div>
    </header>

    <section aria-labelledby="como">
      <h2 id="como" className={styles.h2}>Cómo funciona</h2>
      <ol className={styles.steps}>{s.pasos.map(([titulo, texto]) => <li key={titulo}><h3>{titulo}</h3><p>{texto}</p></li>)}</ol>
      {s.nota && <p className={styles.nota}>{s.nota}</p>}
    </section>

    <section aria-labelledby="otros">
      <h2 id="otros" className={styles.h2}>Otros servicios</h2>
      <ServiceGrid servicios={otros} compacta />
    </section>
  </div>;
}
