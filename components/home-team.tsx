'use client';

import { Star } from 'lucide-react';
import type { Match } from '../lib/models';
import { LastResult, NextMatch, Standing, type NearbyRow } from './inicio';
import { hasStarted } from '../lib/schedule';
import { useNow } from './use-now';
import { useFavorites } from './preferences';
import styles from './inicio.module.css';

/** Lo que la portada enseña de cada equipo: próximo partido, último resultado y puesto. */
export interface HomeTeam {
  id: string;
  name: string;
  /** Sus próximos partidos: al empezar uno, la portada pasa al siguiente sin esperar a que se regenere. */
  next: Match[];
  nextCompetition?: string;
  last?: Match;
  position?: number;
  points?: number;
  played: number;
  competition?: string;
  /** Su fila y las de los rivales de al lado en la tabla. */
  nearby?: NearbyRow[];
}

/**
 * Equipo de la portada: el favorito (solo hay uno) o, sin favorito, el primer equipo.
 * El favorito se guarda en el dispositivo, así que sigue ahí al cerrar la app o el navegador.
 */
function useHomeTeam(teams: HomeTeam[], defaultId: string) {
  const [favorite] = useFavorites().filter(id => teams.some(team => team.id === id));
  const current = teams.find(team => team.id === (favorite ?? defaultId)) ?? teams[0];
  return { current, teamName: favorite ? current?.name : undefined };
}

/** Próximo partido del equipo de la portada. */
export function HomeNext({ teams, defaultId }: { teams: HomeTeam[]; defaultId: string }) {
  const { current, teamName } = useHomeTeam(teams, defaultId);
  const now = useNow(0);
  if (!current) return <NextMatch />;
  return <NextMatch match={current.next.find(match => !hasStarted(match, now))} competition={current.nextCompetition} teamName={teamName}
    picker={teamName ? <p className={styles.favNote}><Star size={12} fill="currentColor" aria-hidden />Tu equipo favorito</p> : undefined} />;
}

/** Último resultado y clasificación del equipo de la portada. */
export function HomeSummary({ teams, defaultId }: { teams: HomeTeam[]; defaultId: string }) {
  const { current, teamName } = useHomeTeam(teams, defaultId);
  if (!current) return null;
  return <>
    <LastResult match={current.last} teamName={teamName} />
    <Standing position={current.position} points={current.points} played={current.played} competition={current.competition} teamId={current.id} teamName={teamName} nearby={current.nearby} />
  </>;
}
