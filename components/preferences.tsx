'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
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
/**
 * Equipo favorito: uno solo. Se guarda en el dispositivo (localStorage). Si quedaron varios de
 * cuando se permitían, vale el primero que se marcó.
 */
export function useFavorites() {
  return usePreference('retuerto-favorites', '').split(',').filter(Boolean).slice(0, 1);
}
const NAME_KEY = 'retuerto-favorite-name';
/** Nombre del favorito para el aviso; si no se guardó, se deduce del identificador («cadete-a» → «Cadete A»). */
const prettyId = (id: string) => id.split('-').map(word => word.length <= 2 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)).join(' ');
function setFavorite(team: Team | null) {
  update(NAME_KEY, team?.name ?? '');
  update('retuerto-favorites', team?.id ?? '');
}

export function Favorite({ team }: { team: Team }) {
  const [current] = useFavorites();
  const currentName = usePreference(NAME_KEY, '') || (current ? prettyId(current) : '');
  const selected = current === team.id;
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    if (!warning) return;
    const timer = window.setTimeout(() => setWarning(false), 9000);
    return () => window.clearTimeout(timer);
  }, [warning]);
  const click = () => {
    if (selected) setFavorite(null);
    else if (current) setWarning(true);
    else setFavorite(team);
  };
  return <>
    <button type="button" className="star" aria-label={`${team.name}: ${selected ? 'quitar de favorito' : 'marcar como favorito'}`} title={selected ? 'Quitar de favorito' : 'Marcar como favorito'} aria-pressed={selected} onClick={click}>
      <Star size={20} fill={selected ? 'currentColor' : 'none'} />
    </button>
    {warning && createPortal(<div className="fav-toast" role="alertdialog" aria-live="assertive" aria-label="Ya tienes un equipo favorito">
      <Star size={18} fill="currentColor" aria-hidden />
      <p><strong>Ya tienes un equipo favorito: {currentName}.</strong> Solo se puede tener uno. Si quieres {team.name}, quita antes la estrella de {currentName} o cámbialo aquí.</p>
      <div>
        <button type="button" className="fav-toast-main" onClick={() => { setFavorite(team); setWarning(false); }}>Cambiar a {team.name}</button>
        <button type="button" onClick={() => setWarning(false)}>Dejar {currentName}</button>
      </div>
    </div>, document.body)}
  </>;
}

export function SettingsPanel({ teams }: { teams: Team[] }) {
  const theme = usePreference('retuerto-theme', 'light');
  const favorites = useFavorites().map(id => teams.find(team => team.id === id)).filter(team => team !== undefined);
  return <div className="settings-grid">
    <section className="panel"><h2>Equipo favorito</h2>
      {favorites.length ? favorites.map(team => <div className="team-row" key={team.id}><Link href={`/equipos/${team.id}`}>{team.name}</Link><Favorite team={team} /></div>)
        : <p>Todavía no tienes equipo favorito. Márcalo con la estrella en <Link href="/equipos">Equipos</Link>.</p>}</section>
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
    <MatchGrid matches={next} teams={teams} empty="Tu equipo favorito no tiene partidos programados." />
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
