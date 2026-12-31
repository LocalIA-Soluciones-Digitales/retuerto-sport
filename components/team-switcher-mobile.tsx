'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { SwitcherGroup } from './team-hub';
import styles from './team-hub.module.css';

/** Carril de equipos agrupados; desplaza solo la barra para mostrar la selección actual. */
export function TeamSwitcherTrack({ groups, current }: { groups: SwitcherGroup[]; current?: string }) {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = track.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active) return;
    const area = row.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < area.left || item.right > area.right - 32) {
      row.scrollLeft += item.left - area.left - (row.clientWidth - item.width) / 2;
    }
  }, [current]);

  return <div ref={track} className={styles.switcherTrack}>
    <Link href="/equipos" className={styles.chip} aria-current={current ? undefined : 'page'}>Todos</Link>
    {groups.map(group => <div key={group.id} className={styles.chipGroup} role="group" aria-label={group.name}>
      <span className={styles.chipLabel} aria-hidden>{group.name}</span>
      {group.teams.map(team => <Link key={team.id} href={`/equipos/${team.id}`} className={styles.chip}
        aria-current={team.id === current ? 'page' : undefined}>{team.name}</Link>)}
    </div>)}
  </div>;
}
