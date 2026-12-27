import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarHeart, ChevronRight, Footprints, IdCard, Info, KeyRound, PartyPopper, Shirt, Smartphone, Ticket, type LucideIcon } from 'lucide-react';
import type { IconoServicio, Servicio } from '../lib/servicios';
import styles from './services.module.css';

export const ICONOS: Record<IconoServicio, LucideIcon> = {
  fisio: CalendarHeart, loteria: Ticket, socio: IdCard, eventos: PartyPopper, tienda: Shirt, jugar: Footprints, app: Smartphone,
};

const esExterno = (href: string) => /^(https?:|mailto:|tel:)/.test(href);

function Accion({ href, label, principal }: { href: string; label: string; principal?: boolean }) {
  const clase = principal ? styles.btn : styles.btnSec;
  return esExterno(href)
    ? <a className={clase} href={href}>{label} <ArrowUpRight size={18} aria-hidden /></a>
    : <Link className={clase} href={href}>{label} <ArrowRight size={18} aria-hidden /></Link>;
}

/** Rejilla de servicios: portada y página /servicios. */
export function ServiceGrid({ servicios, compacta = false }: { servicios: Servicio[]; compacta?: boolean }) {
  return <ul className={compacta ? `${styles.grid} ${styles.compacta}` : styles.grid}>
    {servicios.map(s => {
      const Icon = ICONOS[s.icono];
      return <li key={s.slug}>
        <Link href={`/servicios/${s.slug}`} className={styles.card}>
          <span className={styles.cardIcon}><Icon size={compacta ? 24 : 30} strokeWidth={1.75} aria-hidden /></span>
          <span className={styles.cardTitle}>{s.titulo}</span>
          <span className={styles.cardText}>{s.resumen}</span>
          <span className={styles.cardFoot}>
            {s.conAcceso && !compacta ? <span className={styles.tag}><KeyRound size={12} aria-hidden /> Desde Mi club</span> : <span />}
            <span className={styles.cardArrow}><ArrowRight size={18} aria-hidden /></span>
          </span>
          <Icon className={styles.cardWatermark} size={160} strokeWidth={1} aria-hidden />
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
      <div className={styles.heroInner}>
        <div className={styles.heroText}>
          <nav aria-label="Migas de pan" className={styles.crumbs}>
            <Link href="/servicios">Servicios</Link><ChevronRight size={14} aria-hidden /><span aria-current="page">{s.titulo}</span>
          </nav>
          <h1 className={styles.title}>{s.titulo}</h1>
          <p className={styles.intro}>{s.intro}</p>
          <div className={styles.actions}>
            <Accion href={s.cta.href} label={s.cta.label} principal />
            {s.otra && <Accion href={s.otra.href} label={s.otra.label} />}
          </div>
        </div>
        <div className={styles.emblem} aria-hidden>
          <span className={styles.emblemRing} />
          <span className={styles.emblemDisc}><Icon size={96} strokeWidth={1.5} /></span>
          {s.conAcceso && <span className={styles.emblemBadge}><KeyRound size={14} /> Mi club</span>}
        </div>
      </div>
      <Icon className={styles.heroWatermark} size={520} strokeWidth={.75} aria-hidden />
    </header>

    <section aria-labelledby="como" className={styles.section}>
      <p className={styles.eyebrow}>Paso a paso</p>
      <h2 id="como" className={styles.h2}>Cómo funciona</h2>
      <ol className={styles.steps}>
        {s.pasos.map(([titulo, texto], i) => <li key={titulo} className={styles.step}>
          <span className={styles.stepNum} aria-hidden>{String(i + 1).padStart(2, '0')}</span>
          <h3>{titulo}</h3>
          <p>{texto}</p>
        </li>)}
      </ol>
      {s.nota && <p className={styles.nota}><Info size={18} aria-hidden /> <span>{s.nota}</span></p>}
    </section>

    {s.conAcceso && <aside className={styles.access}>
      <span className={styles.accessIcon}><KeyRound size={26} aria-hidden /></span>
      <div>
        <h2>Todo se hace desde Mi club</h2>
        <p>Entras con el email que diste al club y te llega un enlace. Sin contraseñas ni apps que descargar.</p>
      </div>
      <Link className={styles.accessBtn} href="/mi-club">Entrar en Mi club <ArrowRight size={18} aria-hidden /></Link>
    </aside>}

    <section aria-labelledby="otros" className={styles.section}>
      <p className={styles.eyebrow}>Más para las familias</p>
      <h2 id="otros" className={styles.h2}>Otros servicios</h2>
      <ServiceGrid servicios={otros} compacta />
    </section>
  </div>;
}
