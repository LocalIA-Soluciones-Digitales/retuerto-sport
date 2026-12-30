'use client';

import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import type { SwitcherGroup } from './team-hub';
import styles from './team-hub.module.css';

export function TeamSwitcherMobile({ groups, current }: { groups: SwitcherGroup[]; current?: string }) {
  const router = useRouter();
  return <label className={styles.switcherMobile}>
    <span>Equipo</span>
    <div className={styles.switcherControl}>
      <select aria-label="Cambiar equipo" value={current ?? ''} onChange={event => {
        const id = event.target.value;
        if (!id) router.push('/equipos');
        else if (groups.some(group => group.teams.some(team => team.id === id))) router.push('/equipos/' + encodeURIComponent(id));
      }}>
        <option value="">Todos los equipos</option>
        {groups.map(group => <optgroup key={group.id} label={group.name}>
          {group.teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
        </optgroup>)}
      </select>
      <ChevronDown size={18} aria-hidden />
    </div>
  </label>;
}
