'use client';

import { Check, Shirt } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import type { Match } from '../lib/models';
import type { TeamGroup } from '../lib/team-groups';
import { FilterMenu, Short, tint } from './filter-menu';
import { Crest } from './players';
import styles from './team-picker.module.css';

/** «sáb 2 ene, 10:45 · Union Sport "A"», o sin hora si la federación aún no la ha puesto. */
const nextLine = (match: Match) => {
  const rival = match.clubSide === 'home' ? match.away : match.home;
  if (!match.date) return rival;
  const day = dateLabel(match.date, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}${match.timeTbd ? '' : `, ${dateLabel(match.date, { hour: '2-digit', minute: '2-digit' })}`} · ${rival}`;
};

/**
 * Filtro de equipo: lista por categorías, cada una con el color que tiene en el menú Equipos.
 * De cada equipo se ve su puesto en la liga y su próximo rival. La categoría entera también se puede elegir.
 */
export function TeamPicker({ groups, next, category, team, onCategory, onTeam }: {
  groups: TeamGroup[]; next: Map<string, Match>; category: string; team: string;
  onCategory: (id: string) => void; onTeam: (id: string) => void;
}) {
  const group = groups.find(item => item.id === category);
  const label = group?.teams.find(item => item.id === team)?.name ?? group?.category ?? <Short long="Todos los equipos" short="Equipos" />;
  return <FilterMenu name="Equipo" label={label} icon={<Shirt size={18} aria-hidden />} color={group?.color} className={styles.picker}>
    <>
      <button type="button" className={styles.all} aria-pressed={!category} onClick={() => onCategory('')}>
        <Shirt size={18} aria-hidden /><span>Todos los equipos</span>{!category && <Check size={18} aria-hidden />}
      </button>
      {groups.map(item => <div key={item.id} className={styles.group} style={tint(item.color)}>
        <button type="button" className={styles.category} aria-pressed={category === item.id && !team} onClick={() => onCategory(item.id)}>
          <strong>{item.category}</strong><span>{item.age}</span>
          <small>{category === item.id && !team ? <Check size={18} aria-label="Elegida" /> : 'Ver todos'}</small>
        </button>
        <ul>{item.teams.map(entry => {
          const match = next.get(entry.id);
          return <li key={entry.id}>
            <button type="button" className={styles.team} aria-pressed={team === entry.id} onClick={() => onTeam(entry.id)}>
              <b className={styles.position}>{entry.position ? <><span className="sr-only">Puesto </span>{entry.position}º</> : '–'}</b>
              <span className={styles.text}><strong>{entry.name}</strong><small>{match ? nextLine(match) : entry.sub}</small></span>
              {team === entry.id ? <Check size={18} aria-hidden /> : match && <Crest name={match.clubSide === 'home' ? match.away : match.home} size={28} />}
            </button>
          </li>;
        })}</ul>
      </div>)}
    </>
  </FilterMenu>;
}
