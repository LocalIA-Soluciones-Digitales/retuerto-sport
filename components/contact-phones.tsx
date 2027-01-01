'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Phone } from 'lucide-react';
import { CopyButton } from './contact-tools';
import styles from './contact-page.module.css';

export interface ContactCategory { name: string; from?: number; to?: number }
export interface ContactArea { name: string; label: string; href: string; photo: string; list: ContactCategory[] }

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Los dos teléfonos en una escena partida. Cada mitad lleva sus años de nacimiento; al pulsar uno, se señala su categoría y su teléfono. */
export function ContactPhones({ areas }: { areas: ContactArea[] }) {
  const [year, setYear] = useState<number | null>(null);
  const dated = areas.flatMap(area => area.list).filter(item => item.from && item.to);
  const first = Math.min(...dated.map(item => item.from!));
  const last = Math.max(...dated.map(item => item.to!));
  // Los extremos no llevan fechas: en la primera mitad, los mayores; en la segunda, los más pequeños.
  const halves = areas.map((area, index) => ({
    ...area,
    groups: area.list.map(item => item.from && item.to
      ? { name: item.name, years: range(item.from, item.to), note: '' }
      : { name: item.name, years: dated.length ? [index === 0 ? first - 1 : last + 1] : [], note: index === 0 ? 'o antes' : 'o después' }),
  }));
  const chosen = year === null ? undefined : halves.flatMap(half => half.groups.map(group => ({ half, group }))).find(({ group }) => group.years.includes(year));

  return <section className={styles.split} aria-label="Teléfonos">
    {halves.map(half => {
      const mine = chosen?.half.name === half.name ? chosen.group : undefined;
      return <article key={half.name} data-dim={chosen && !mine || undefined}>
        <div className={styles.player}><Image src={half.photo} alt="" fill sizes="(min-width: 900px) 30vw, 60vw" /></div>
        <div className={styles.line}>
          <h2>{half.name}</h2>
          <p aria-live="polite">{mine ? <span key={mine.name}>Le toca <b>{mine.name.toLowerCase()}</b>. Llama aquí:</span> : 'Plazas, inscripciones y dudas'}</p>
          <a className={styles.number} href={half.href}>{half.label}</a>
          <div className={styles.actions}>
            <a className={styles.call} href={half.href} aria-label={`Llamar a ${half.name.toLowerCase()}`}><Phone size={18} aria-hidden />Llamar</a>
            <CopyButton value={half.label} label={`el teléfono de ${half.name.toLowerCase()}`} />
          </div>
        </div>
        <ol className={styles.ruler} aria-label={`Año de nacimiento, ${half.name.toLowerCase()}`}>{half.groups.map(group =>
          <li key={group.name} data-on={mine?.name === group.name || undefined} style={{ flexGrow: group.note ? 1.6 : group.years.length }}>
            <b>{group.name}</b>
            <span>{group.years.map(value => <button key={value} type="button" aria-pressed={year === value} onClick={() => setYear(year === value ? null : value)}>
              {value}{group.note && <small> {group.note}</small>}
            </button>)}</span>
          </li>)}</ol>
      </article>;
    })}
  </section>;
}
