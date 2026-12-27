'use client';

import { Star } from 'lucide-react';
import type { Match } from '../lib/models';
import { LastResult, NextMatch, Standing } from './inicio';
import { update, useFavorites, usePreference } from './preferences';
import styles from './inicio.module.css';

/** Lo que la portada enseña de cada equipo: próximo partido, último resultado y puesto. */
export interface HomeTeam {
  id: string;
  name: string;
  next?: Match;
  nextCompetition?: string;
  last?: Match;
  position?: number;
  points?: number;
  played: number;
  competition?: string;
}

const CHOICE_KEY = 'retuerto-home-team';

/**
 * Equipo de la portada. Sin favoritos, el primer equipo. Con favoritos, el último que se eligió
 * en la portada o, si no, el primer favorito. Todo se guarda en el dispositivo (localStorage),
 * así que sigue ahí al cerrar la app o el navegador.
 */
function useHomeTeam(teams: HomeTeam[], defaultId: string) {
  const favorites = useFavorites().filter(id => teams.some(team => team.id === id));
  const choice = usePreference(CHOICE_KEY, '');
  const options = favorites.length ? [...favorites, ...(favorites.includes(defaultId) ? [] : [defaultId])] : [];
  const id = options.includes(choice) ? choice : favorites[0] ?? defaultId;
  const current = teams.find(team => team.id === id) ?? teams.find(team => team.id === defaultId) ?? teams[0];
  return { current, options: options.map(option => teams.find(team => team.id === option)!), favorites, isDefault: current?.id === defaultId };
}

function Picker({ options, current, favorites }: { options: HomeTeam[]; current: HomeTeam; favorites: string[] }) {
  if (options.length < 2) return null;
  return <div className={styles.picker} role="group" aria-label="Equipo de la portada">
    {options.map(team => <button key={team.id} type="button" aria-pressed={team.id === current.id} onClick={() => update(CHOICE_KEY, team.id)}>
      {favorites.includes(team.id) && <Star size={12} fill="currentColor" aria-hidden />}{team.name}
    </button>)}
  </div>;
}

/** Próximo partido del equipo de la portada, con selector si hay varios favoritos. */
export function HomeNext({ teams, defaultId }: { teams: HomeTeam[]; defaultId: string }) {
  const { current, options, favorites, isDefault } = useHomeTeam(teams, defaultId);
  if (!current) return <NextMatch />;
  return <NextMatch match={current.next} competition={current.nextCompetition} teamName={isDefault && !favorites.length ? undefined : current.name}
    picker={<Picker options={options} current={current} favorites={favorites} />} />;
}

/** Último resultado y clasificación del equipo de la portada. */
export function HomeSummary({ teams, defaultId }: { teams: HomeTeam[]; defaultId: string }) {
  const { current, favorites, isDefault } = useHomeTeam(teams, defaultId);
  if (!current) return null;
  const teamName = isDefault && !favorites.length ? undefined : current.name;
  return <>
    <LastResult match={current.last} teamName={teamName} />
    <Standing position={current.position} points={current.points} played={current.played} competition={current.competition} teamId={current.id} teamName={teamName} />
  </>;
}
