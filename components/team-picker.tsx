'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { TeamGroup } from '../lib/team-groups';
import styles from './team-picker.module.css';

const tint = (color: string) => ({ '--cat': color }) as React.CSSProperties;

/**
 * Filtro de equipo: un desplegable en lista con los equipos separados por categoría, cada una con
 * el color que tiene en el menú Equipos. El nombre de la categoría también se puede elegir.
 */
export function TeamPicker({ groups, category, team, onCategory, onTeam }: {
  groups: TeamGroup[]; category: string; team: string;
  onCategory: (id: string) => void; onTeam: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const group = groups.find(item => item.id === category);
  const label = group?.teams.find(item => item.id === team)?.name ?? group?.category ?? 'Todos los equipos';
  const choose = (action: () => void) => { action(); setOpen(false); trigger.current?.focus({ preventScroll: true }); };

  useEffect(() => {
    if (!open) return;
    // La lista se abre con lo elegido a la vista.
    const box = menu.current;
    const selected = box?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (box && selected) box.scrollTop += selected.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return <div ref={root} className={styles.root}>
    <button ref={trigger} type="button" className={styles.trigger} data-on={group ? '' : undefined} style={group && tint(group.color)}
      aria-expanded={open} aria-controls="lista-equipos" aria-label={`Equipo: ${label}. Cambiar`} onClick={() => setOpen(value => !value)}>
      {group && <i className={styles.dot} aria-hidden />}
      <span>{label}</span><ChevronDown size={16} aria-hidden />
    </button>

    {open && <div ref={menu} id="lista-equipos" className={styles.menu} role="group" aria-label="Elige equipo">
      <button type="button" className={styles.all} aria-pressed={!category} onClick={() => choose(() => onCategory(''))}>
        <span>Todos los equipos</span>{!category && <Check size={16} aria-hidden />}
      </button>
      {groups.map(item => <div key={item.id} className={styles.group} style={tint(item.color)}>
        <button type="button" className={styles.category} aria-pressed={category === item.id && !team} onClick={() => choose(() => onCategory(item.id))}>
          <span>{item.category}</span><small>Ver todos</small>
        </button>
        <ul>{item.teams.map(entry => <li key={entry.id}>
          <button type="button" className={styles.team} aria-pressed={team === entry.id} onClick={() => choose(() => onTeam(entry.id))}>
            <span>{entry.name}</span>{team === entry.id && <Check size={16} aria-hidden />}
          </button>
        </li>)}</ul>
      </div>)}
    </div>}
  </div>;
}
