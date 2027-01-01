'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { FASES, TONO_FASE, type Fase, type Lesion } from './tipos';
import styles from './clinica.module.css';

const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const ORDEN: Fase[] = ['valorar', 'activa', 'recuperacion', 'grupo'];

/** Buscar la ficha de cualquier jugador y, debajo, las lesiones abiertas por fase. */
export function FichasFisio({ lesiones, jugadores }: { lesiones: Lesion[]; jugadores: Opcion[] }) {
  const [busca, setBusca] = useState('');
  const q = normal(busca.trim());
  const encontrados = q.length < 2 ? [] : jugadores.filter(j => normal(j.label).includes(q));
  const hoy = diaMadrid();
  const jugador = (id: string) => jugadores.find(j => j.id === id);
  const abiertas = lesiones.filter(l => l.estado !== 'alta');

  return <>
    <section className={ui.section}>
      <label className={ui.search} style={{ maxWidth: 460 }}><Search size={16} aria-hidden />
        <input className={ui.input} type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar jugador para abrir su ficha" aria-label="Buscar jugador" /></label>
      {q.length >= 2 && (encontrados.length ? <ul className={styles.resultados}>{encontrados.slice(0, 12).map(j => <li key={j.id}>
        <Link href={`/gestion/fisio/jugador/${j.id}`}><span><strong>{j.label}</strong><small>{j.grupo ?? 'Sin equipo'}</small></span><ChevronRight size={17} aria-hidden /></Link></li>)}</ul>
        : <p className={ui.muted}>Ningún jugador coincide.</p>)}
    </section>
    {!abiertas.length && <p className={ui.empty}>Nadie está lesionado ahora mismo. Para apuntar una lesión, busca al jugador y abre su ficha.</p>}
    {ORDEN.map(f => {
      const filas = abiertas.filter(l => l.estado === f);
      return filas.length > 0 && <section key={f} className={ui.section}>
        <h2 className={ui.sectionTitle}><span className={`${ui.badge} ${ui[TONO_FASE[f]]}`}>{FASES[f]}</span><small>{filas.length}</small></h2>
        <ul className={styles.resultados}>{filas.map(l => <li key={l.id}><Link href={`/gestion/fisio/jugador/${l.jugador_id}`}>
          <span><strong>{jugador(l.jugador_id)?.label ?? 'Jugador dado de baja'}</strong><small>{[jugador(l.jugador_id)?.grupo, l.descripcion, l.zona].filter(Boolean).join(' · ')}</small></span>
          {l.alta_prevista && <small data-tarde={l.alta_prevista < hoy || undefined}>{l.alta_prevista < hoy ? 'Debía volver' : 'Vuelta'} {fecha(l.alta_prevista)}</small>}
          <ChevronRight size={17} aria-hidden /></Link></li>)}</ul>
      </section>;
    })}
  </>;
}
