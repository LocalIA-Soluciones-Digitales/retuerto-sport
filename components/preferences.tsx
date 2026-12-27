'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import type { Match, Team } from '../lib/models';
import { MatchGrid } from './content';

const changeEvent = 'retuerto-preferences';
const subscribe = (callback: () => void) => {
  window.addEventListener(changeEvent, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener('storage', callback);
  };
};
export function usePreference(key: string, fallback: string) {
  const read = () => {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  };
  return useSyncExternalStore(subscribe, read, () => fallback);
}
export function update(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { return; }
  window.dispatchEvent(new Event(changeEvent));
}
export function useFavorites() {
  return usePreference('retuerto-favorites', '').split(',').filter(Boolean);
}
export function Favorite({ team }: { team: Team }) {
  const favorites = useFavorites();
  const selected = favorites.includes(team.id);
  return <button type="button" className="star" aria-label={`${team.name}: ${selected ? 'quitar de favoritos' : 'marcar como favorito'}`} title={selected ? 'Quitar de favoritos' : 'Marcar como favorito'} aria-pressed={selected}
    onClick={() => update('retuerto-favorites', (selected ? favorites.filter(id => id !== team.id) : [...favorites, team.id]).join(','))}>
    <Star size={20} fill={selected ? 'currentColor' : 'none'} />
  </button>;
}

export function SettingsPanel({ teams }: { teams: Team[] }) {
  const theme = usePreference('retuerto-theme', 'light');
  const favorites = useFavorites().map(id => teams.find(team => team.id === id)).filter(team => team !== undefined);
  return <div className="settings-grid">
    <section className="panel"><h2>Equipos favoritos</h2>
      {favorites.length ? favorites.map(team => <div className="team-row" key={team.id}><Link href={`/equipos/${team.id}`}>{team.name}</Link><Favorite team={team} /></div>)
        : <p>Todavía no tienes favoritos. Puedes añadirlos desde <Link href="/equipos">Equipos</Link>.</p>}</section>
    <section className="panel"><h2>Apariencia</h2><label>Tema visual<select value={theme} onChange={event => update('retuerto-theme', event.target.value)}>
      <option value="light">Claro</option><option value="dark">Oscuro</option><option value="system">Según el dispositivo</option>
    </select></label></section>
    <section className="panel"><h2>Datos</h2><p>Los partidos, resultados y clasificaciones se actualizan automáticamente desde la Federación Vizcaína de Fútbol.</p></section>
  </div>;
}

/** Próximo partido de cada equipo favorito (se guarda en el dispositivo). */
export function FavoriteMatches({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  const favorites = useFavorites();
  if (!favorites.length) return null;
  const next = favorites
    .map(id => matches.find(match => match.teamId === id && match.status !== 'finished'))
    .filter((match): match is Match => Boolean(match));
  return <section className="block">
    <div className="section-heading"><h2>Tus equipos</h2><Link href="/ajustes">Gestionar</Link></div>
    <MatchGrid matches={next} teams={teams} empty="Tus equipos favoritos no tienen partidos programados." />
  </section>;
}

export function ClientInit() {
  const theme = usePreference('retuerto-theme', 'light');
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(error => console.error('Registro PWA:', error));
    }
  }, []);
  return null;
}
