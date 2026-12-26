'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Category, Team } from '../lib/models';
import styles from './families.module.css';

/**
 * «¿Cuándo juega mi equipo?»: elegir el equipo lleva directamente a su ficha (próximo partido,
 * calendario y resultados). Sin JavaScript el formulario sigue funcionando: abre la agenda filtrada.
 */
export function TeamJump({ teams, categories, label = '¿Cuándo juega tu equipo?' }: { teams: Pick<Team, 'id' | 'name' | 'categoryId'>[]; categories: Category[]; label?: string }) {
  const router = useRouter();
  const id = useId();
  const [team, setTeam] = useState('');
  const groups = [...categories].sort((a, b) => a.order - b.order)
    .map(category => ({ category, teams: teams.filter(item => item.categoryId === category.id) }))
    .filter(group => group.teams.length);
  return <form className={styles.jump} action="/partidos" method="get" onSubmit={event => {
    if (!team) return;
    event.preventDefault();
    router.push(`/equipos/${team}`);
  }}>
    <label htmlFor={id}>{label}</label>
    <div className={styles.jumpRow}>
      <select id={id} name="equipo" value={team} onChange={event => setTeam(event.target.value)} required>
        <option value="">Elige el equipo</option>
        {groups.map(({ category, teams: list }) => <optgroup key={category.id} label={category.name}>
          {list.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </optgroup>)}
      </select>
      <button type="submit" className="button primary">Ver <ArrowRight size={16} aria-hidden /></button>
    </div>
  </form>;
}
