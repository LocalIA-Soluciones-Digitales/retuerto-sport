'use client';

import Link from 'next/link';
import { Check, Shirt } from 'lucide-react';
import type { TeamGroup } from '../lib/team-groups';
import { FilterMenu, tint } from './filter-menu';
import picker from './team-picker.module.css';
import hub from './team-hub.module.css';

/**
 * Lista de equipos por categorías, cada una con su color. Con `onTeam` los equipos son botones que eligen;
 * sin él, enlaces a su ficha (y la categoría, a su apartado en Equipos).
 */
export function TeamMenu({ name, groups, current, onTeam }: { name: string; groups: TeamGroup[]; current?: string; onTeam?: (id: string) => void }) {
  const group = groups.find(item => item.teams.some(team => team.id === current));
  const label = group?.teams.find(team => team.id === current)?.name ?? 'Todos los equipos';
  return <FilterMenu name={name} label={label} icon={<Shirt size={18} aria-hidden />} color={group?.color}>
    {!onTeam && <Link href="/equipos" className={picker.all} aria-current={current ? undefined : 'page'}>
      <Shirt size={18} aria-hidden /><span>Todos los equipos</span>{!current && <Check size={18} aria-hidden />}
    </Link>}
    {groups.map(item => <div key={item.id} className={picker.group} style={tint(item.color)}>
      {onTeam
        ? <p className={picker.category}><strong>{item.category}</strong><span>{item.age}</span></p>
        : <Link href={`/equipos#${item.id}`} className={picker.category}><strong>{item.category}</strong><span>{item.age}</span><small>Ver todos</small></Link>}
      <ul>{item.teams.map(team => {
        const selected = team.id === current;
        const content = <>
          <b className={picker.position}>{team.position ? <><span className="sr-only">Puesto </span>{team.position}º</> : '–'}</b>
          <span className={picker.text}><strong>{team.name}</strong><small>{team.sub}</small></span>
          {selected && <Check size={18} aria-hidden />}
        </>;
        return <li key={team.id}>{onTeam
          ? <button type="button" className={picker.team} aria-pressed={selected} onClick={() => onTeam(team.id)}>{content}</button>
          : <Link href={`/equipos/${team.id}`} className={picker.team} aria-current={selected ? 'page' : undefined}>{content}</Link>}</li>;
      })}</ul>
    </div>)}
  </FilterMenu>;
}

/** Barra para pasar de un equipo a otro, en Equipos y en la ficha de cada uno. */
export function TeamSwitcher({ groups, current }: { groups: TeamGroup[]; current?: string }) {
  return <nav className={hub.switcher} aria-label="Elegir equipo"><TeamMenu name="Equipo" groups={groups} current={current} /></nav>;
}
