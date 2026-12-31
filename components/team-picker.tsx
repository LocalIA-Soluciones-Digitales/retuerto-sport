'use client';

import { useRef } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { TeamGroup } from '../lib/team-groups';
import styles from './team-picker.module.css';

const tint = (color: string) => ({ '--cat': color }) as React.CSSProperties;

/**
 * Filtro de equipo: un botón que abre todos los equipos separados por categoría, con los mismos
 * colores que el menú Equipos. En pantallas anchas, además, las categorías quedan a la vista.
 */
export function TeamPicker({ groups, category, team, onCategory, onTeam }: {
  groups: TeamGroup[]; category: string; team: string;
  onCategory: (id: string) => void; onTeam: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const group = groups.find(item => item.id === category);
  const label = group?.teams.find(item => item.id === team)?.name ?? group?.category ?? 'Todos los equipos';
  const chooseCategory = (id: string) => { onCategory(id); close(); };
  const chooseTeam = (id: string) => { onTeam(id); close(); };

  return <>
    <button type="button" className={styles.trigger} data-on={group ? '' : undefined} style={group && tint(group.color)}
      aria-haspopup="dialog" aria-label={`Equipo: ${label}. Cambiar`} onClick={() => dialog.current?.showModal()}>
      {group && <i className={styles.dot} aria-hidden />}
      <span>{label}</span><ChevronDown size={16} aria-hidden />
    </button>

    <div className={styles.chips} role="group" aria-label="Categoría">
      {groups.map(item => <button key={item.id} type="button" className={styles.chip} style={tint(item.color)}
        aria-pressed={category === item.id} onClick={() => onCategory(category === item.id && !team ? '' : item.id)}>{item.category}</button>)}
    </div>

    {/* Pulsar en el fondo (el propio <dialog>, fuera de la caja) lo cierra; Escape ya lo hace el navegador */}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="elige-equipo" onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className={styles.box}>
        <header className={styles.head}>
          <h2 id="elige-equipo">Elige equipo</h2>
          <button type="button" className={styles.all} aria-pressed={!category} onClick={() => chooseCategory('')}>Todos los equipos</button>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={close}><X size={20} aria-hidden /></button>
        </header>
        <ul className={styles.groups}>{groups.map(item => <li key={item.id} className={styles.group} style={tint(item.color)}>
          <button type="button" className={styles.category} aria-pressed={category === item.id && !team} onClick={() => chooseCategory(item.id)}>
            <span className={styles.name}>{item.category}</span>
            <span className={styles.hint}>Ver todos</span>
            <span className={styles.age}>{item.age}</span>
          </button>
          <ul className={styles.teams}>{item.teams.map(entry => <li key={entry.id}>
            <button type="button" aria-pressed={team === entry.id} onClick={() => chooseTeam(entry.id)}>
              <span>{entry.name}</span>
              {entry.position ? <b title={`${entry.position}º en su liga`}>{entry.position}º</b> : null}
            </button>
          </li>)}</ul>
        </li>)}</ul>
      </div>
    </dialog>
  </>;
}
