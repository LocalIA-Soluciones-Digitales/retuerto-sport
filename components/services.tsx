import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarHeart, ChevronDown, Footprints, IdCard, Info, KeyRound, PartyPopper, Shirt, Smartphone, Ticket, type LucideIcon } from 'lucide-react';
import type { IconoServicio, Servicio } from '../lib/servicios';
import { OpenFromHash } from './open-from-hash';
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

/** Directorio de servicios con acceso directo y una guía desplegable por servicio.
 * Conserva los anclajes /servicios#<slug> y OpenFromHash.
 */
export function ServiceList({ servicios }: { servicios: Servicio[] }) {
  return <>
    <OpenFromHash />
    <ul className={styles.list}>
      {servicios.map(s => {
        const Icon = ICONOS[s.icono];
        return <li key={s.slug} className={styles.card}>
          <div className={styles.cardHead}>
            <span className={styles.icon}><Icon size={28} strokeWidth={1.8} aria-hidden /></span>
            <div className={styles.head}>
              <h2 className={styles.title}>{s.titulo}</h2>
              {s.conAcceso && <span className={styles.tag}><KeyRound size={12} aria-hidden /> Mi club</span>}
            </div>
          </div>
          <p className={styles.text}>{s.resumen}</p>
          <div className={styles.actions}>
            <Accion href={s.cta.href} label={s.cta.label} principal />
            {s.otra && <Accion href={s.otra.href} label={s.otra.label} />}
          </div>
          <details id={s.slug} className={styles.item}>
            <summary className={styles.summary}>
              <span className={styles.closedLabel}>Cómo funciona</span>
              <span className={styles.openLabel}>Ocultar información</span>
              <ChevronDown className={styles.chevron} size={18} aria-hidden />
            </summary>
            <div className={styles.body}>
              <p className={styles.intro}>{s.intro}</p>
              <ol className={styles.steps}>
                {s.pasos.map(([titulo, texto], i) => <li key={titulo} className={styles.step}>
                  <span className={styles.stepNum} aria-hidden>{i + 1}</span>
                  <div><h3>{titulo}</h3><p>{texto}</p></div>
                </li>)}
              </ol>
              {s.nota && <p className={styles.nota}><Info size={18} aria-hidden /> <span>{s.nota}</span></p>}
              {s.conAcceso && <p className={styles.access}><KeyRound size={15} aria-hidden /> Accede a Mi club con el email que diste al club.</p>}
            </div>
          </details>
        </li>;
      })}
    </ul>
  </>;
}
