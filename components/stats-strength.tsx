import Link from 'next/link';
import type { StatTeam, Tally } from '../lib/club-stats';
import { num, vars } from './stats-format';
import styles from './stats-strength.module.css';

interface Spot { team: StatTeam; total: Tally; /** % de goles frente a la media de su grupo. */ attack: number; conceded: number }

/** «38 % más»: redondeado, porque la estimación no da para más precisión. */
const versus = (value: number) => Math.abs(value) < .5 ? 'Como la media' : `${Math.round(Math.abs(value))} % ${value > 0 ? 'más' : 'menos'}`;

/** Barra que sale de la media del grupo: a la derecha (verde), mejor; a la izquierda (rojo), peor. */
function Versus({ value, better, max, goals }: { value: number; better: boolean; max: number; goals: number }) {
  const level = Math.abs(value) < .5;
  return <td>
    <span className={styles.value}><b>{versus(value)}</b><small>{num(goals, 1)} por partido</small></span>
    <span className={styles.bar} aria-hidden>{!level && <i data-r={better ? 'W' : 'L'} style={vars({ '--v': Math.abs(value) / max })} />}</span>
  </td>;
}

/** Ataque y defensa de cada equipo, por categorías. Comparar con la media del grupo permite juntar un juvenil y un benjamín. */
export function StrengthTable({ rows, categories }: { rows: { team: StatTeam; total: Tally }[]; categories: { id: string; name: string }[] }) {
  const spots = rows.flatMap(({ team, total }): Spot[] => team.strength && total.played
    ? [{ team, total, attack: (team.strength.attack - 1) * 100, conceded: (team.strength.defence - 1) * 100 }] : []);
  if (!spots.length) return <p className="empty">Hacen falta más jornadas para medir la fuerza de los equipos.</p>;
  const max = Math.max(30, ...spots.flatMap(spot => [Math.abs(spot.attack), Math.abs(spot.conceded)]));
  const groups = categories.map(category => ({ ...category, spots: spots.filter(spot => spot.team.categoryId === category.id) })).filter(group => group.spots.length);
  const tops = [
    { title: 'Los que más marcan', list: spots.filter(spot => spot.attack >= .5).sort((a, b) => b.attack - a.attack), value: (spot: Spot) => spot.attack },
    { title: 'Los que menos encajan', list: spots.filter(spot => spot.conceded <= -.5).sort((a, b) => a.conceded - b.conceded), value: (spot: Spot) => spot.conceded },
  ].filter(item => item.list.length);
  // Con una sola categoría la tabla ya se lee de un vistazo: la lista de los mejores sobra.
  const ranked = groups.length > 1 && tops.length > 0;
  return <div className={styles.layout} data-ranked={ranked || undefined}>
    <div className={styles.panel}><table>
      <caption className="sr-only">Goles marcados y encajados por cada equipo frente a la media de su grupo</caption>
      <thead><tr><th scope="col">Equipo</th>{['Goles que marca', 'Goles que encaja'].map(label => <th key={label} scope="col">{label}
        <span className={styles.scale} aria-hidden><span>peor</span><span>media</span><span>mejor</span></span></th>)}</tr></thead>
      {groups.map(group => <tbody key={group.id} style={vars({ '--cat': group.spots[0].team.color })}>
        {groups.length > 1 && <tr className={styles.group}><th scope="rowgroup" colSpan={3}>{group.name}</th></tr>}
        {group.spots.map(({ team, total, attack, conceded }) => <tr key={team.id}>
          <th scope="row"><Link href={`/equipos/${team.id}`}>{team.name}</Link></th>
          <Versus value={attack} better={attack > 0} max={max} goals={total.goalsFor / total.played} />
          <Versus value={conceded} better={conceded < 0} max={max} goals={total.goalsAgainst / total.played} />
        </tr>)}
      </tbody>)}
    </table></div>
    {ranked && <div className={styles.tops}>{tops.map(({ title, list, value }) => <section key={title}><h3>{title}</h3>
      <ol>{list.slice(0, 9).map(spot => <li key={spot.team.id} style={vars({ '--cat': spot.team.color })}>
        <Link href={`/equipos/${spot.team.id}`}><span className="cat-dot" />{spot.team.name}</Link><b>{versus(value(spot))}</b></li>)}</ol>
    </section>)}</div>}
  </div>;
}
