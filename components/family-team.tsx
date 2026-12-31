'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Bell, CalendarPlus } from 'lucide-react';
import type { TeamGroup } from '../lib/team-groups';
import { Crest } from './players';
import { useFavorites } from './preferences';
import { TeamMenu } from './team-switcher';
import styles from './club-page.module.css';

export interface FamilyMatch { teamId: string; home: string; away: string; clubSide: 'home' | 'away'; when: string; venue: string; href: string }

/** «¿Cuándo juega?»: se elige un equipo y salen su próximo partido y los accesos que usa una familia. */
export function FamilyTeam({ groups, matches }: { groups: TeamGroup[]; matches: FamilyMatch[] }) {
  const [chosen, setChosen] = useState('');
  const [favorite] = useFavorites();
  const teams = groups.flatMap(group => group.teams);
  const team = teams.find(item => item.id === chosen) ?? teams.find(item => item.id === favorite) ?? teams[0];
  if (!team) return null;
  const match = matches.find(item => item.teamId === team.id);
  return <div className={styles.family}>
    <h3>¿Cuándo juega?</h3>
    <div className={styles.familyPick}><TeamMenu name="Equipo" groups={groups} current={team.id} onTeam={setChosen} /></div>
    <div key={team.id} className={styles.familyMatch} aria-live="polite">
      {match ? <Link href={match.href}>
        <span className={styles.versus}>
          <span><Crest name={match.home} club={match.clubSide === 'home'} size={52} /><b>{match.home}</b></span>
          <i>vs</i>
          <span><Crest name={match.away} club={match.clubSide === 'away'} size={52} /><b>{match.away}</b></span>
        </span>
        <strong>{match.when}</strong>
        <small>{match.clubSide === 'home' ? 'En casa' : 'Fuera'}{match.venue && ` · ${match.venue}`}</small>
      </Link> : <p>{team.name} no tiene partidos publicados por ahora.</p>}
    </div>
    <div className={styles.familyLinks}>
      <a href={`/calendario/${team.id}.ics`} download={`${team.id}.ics`}><CalendarPlus size={18} aria-hidden />Añadir al calendario</a>
      <Link href={`/ajustes?equipo=${team.id}#avisos`}><Bell size={18} aria-hidden />Recibir avisos</Link>
      <Link href={`/equipos/${team.id}`}><ArrowRight size={18} aria-hidden />Ver el equipo</Link>
    </div>
  </div>;
}
