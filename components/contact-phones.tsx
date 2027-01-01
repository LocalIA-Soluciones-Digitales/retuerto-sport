'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Phone } from 'lucide-react';
import { CopyButton } from './contact-tools';
import styles from './contact-page.module.css';

export interface ContactCategory { name: string; born: string; from?: number; to?: number }
export interface ContactArea { name: string; label: string; href: string; photo: string; list: ContactCategory[] }

/** Los dos teléfonos, con un buscador: se pulsa el año de nacimiento y señala la categoría y a quién llamar. */
export function ContactPhones({ areas }: { areas: ContactArea[] }) {
  const [year, setYear] = useState<number | null>(null);
  const all = areas.flatMap(area => area.list.map(item => ({ ...item, area })));
  const dated = all.filter(item => item.from && item.to);
  const first = Math.min(...dated.map(item => item.from!));
  const last = Math.max(...dated.map(item => item.to!));
  const years = dated.length ? Array.from({ length: last - first + 3 }, (_, index) => first - 1 + index) : [];
  // Los extremos no llevan fechas: antes del primer año, aficionados; después del último, los más pequeños.
  const match = year === null ? undefined
    : year < first ? all.find(item => !item.from) : year > last ? all.findLast(item => !item.from) : dated.find(item => year >= item.from! && year <= item.to!);

  return <section className={styles.phones} aria-label="Teléfonos">
    {years.length > 0 && <div className={styles.finder}>
      <h2 id="t-ano">¿En qué año nació el jugador?</h2>
      <div className={styles.years} role="group" aria-labelledby="t-ano">{years.map(value =>
        <button key={value} type="button" aria-pressed={year === value} onClick={() => setYear(year === value ? null : value)}>
          {value < first ? `${value} o antes` : value > last ? `${value} o después` : value}
        </button>)}</div>
      <p className={styles.result} aria-live="polite">{match
        ? <span key={match.name}><b>{match.name}</b> Llama a {match.area.name.toLowerCase()}: <a href={match.area.href}>{match.area.label}</a></span>
        : <span>Pulsa el año y te decimos su categoría y a qué teléfono llamar.</span>}</p>
    </div>}
    {areas.map(area => <article key={area.name} data-dim={match && match.area.name !== area.name || undefined}>
      <div className={styles.cardPhoto}><Image src={area.photo} alt="" fill sizes="(min-width: 900px) 26vw, 50vw" /></div>
      <h2>{area.name}</h2>
      <ul>{area.list.map(item => <li key={item.name} data-on={match?.name === item.name || undefined}><b>{item.name}</b><span>{item.born}</span></li>)}</ul>
      <a className={styles.number} href={area.href}>{area.label}</a>
      <div className={styles.actions}>
        <a className={styles.call} href={area.href} aria-label={`Llamar a ${area.name.toLowerCase()}`}><Phone size={18} aria-hidden />Llamar</a>
        <CopyButton value={area.label} label={`el teléfono de ${area.name.toLowerCase()}`} />
      </div>
    </article>)}
  </section>;
}
