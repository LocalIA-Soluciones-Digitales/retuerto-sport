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

/**
 * Servicios en una sola página: cada uno es un desplegable con qué es, los pasos y el botón para hacerlo.
 * Cada servicio tiene su ancla (/servicios#fisio); las antiguas /servicios/<slug> redirigen ahí y el
 * desplegable se abre solo (OpenFromHash).
 */
export function ServiceList({ servicios }: { servicios: Servicio[] }) {
  return <>
    <OpenFromHash />
    <ul className={styles.list}>
      {servicios.map(s => {
        const Icon = ICONOS[s.icono];
        return <li key={s.slug}>
          <details id={s.slug} className={styles.item}>
            <summary className={styles.summary}>
              <span className={styles.icon}><Icon size={26} strokeWidth={1.75} aria-hidden /></span>
              <span className={styles.head}>
                <span className={styles.title}>{s.titulo}</span>
                <span className={styles.text}>{s.resumen}</span>
              </span>
              {s.conAcceso && <span className={styles.tag}><KeyRound size={12} aria-hidden /> Mi club</span>}
              <ChevronDown className={styles.chevron} size={20} aria-hidden />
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
              <div className={styles.actions}>
                <Accion href={s.cta.href} label={s.cta.label} principal />
                {s.otra && <Accion href={s.otra.href} label={s.otra.label} />}
              </div>
              {s.conAcceso && <p className={styles.access}><KeyRound size={15} aria-hidden /> Se hace desde Mi club: entras con el email que diste al club.</p>}
            </div>
          </details>
        </li>;
      })}
    </ul>
  </>;
}
