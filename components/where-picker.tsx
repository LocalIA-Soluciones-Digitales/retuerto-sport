'use client';

import { Check, House, MapPin, Trophy } from 'lucide-react';
import { FilterMenu, Short } from './filter-menu';
import styles from './where-picker.module.css';

const OPTIONS = [
  { value: '', label: 'Casa y fuera', Icon: Trophy },
  { value: 'home', label: 'En casa', Icon: House },
  { value: 'away', label: 'Fuera', Icon: MapPin },
] as const;

/** Filtro de campo: casa y fuera, solo en casa o solo fuera, con los partidos que hay de cada uno. */
export function WherePicker({ value, counts, onChange }: { value: string; counts: Record<string, number>; onChange: (value: string) => void }) {
  const current = OPTIONS.find(item => item.value === value) ?? OPTIONS[0];
  return <FilterMenu name="Campo" className={styles.picker} color={value ? 'var(--red)' : undefined} icon={<current.Icon size={18} aria-hidden />}
    label={value ? current.label : <Short long="Casa y fuera" short="Campo" />}>
    {OPTIONS.map(({ value: option, label, Icon }) => <button key={option} type="button" className={styles.option} aria-pressed={value === option} onClick={() => onChange(option)}>
      <span className={styles.icon}><Icon size={18} aria-hidden /></span>
      <span className={styles.text}><strong>{label}</strong><small>{counts[option]} {counts[option] === 1 ? 'partido' : 'partidos'}</small></span>
      {value === option && <Check size={18} aria-hidden />}
    </button>)}
  </FilterMenu>;
}
