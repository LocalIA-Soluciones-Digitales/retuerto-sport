'use client';

import Link from 'next/link';
import type { StatTeam } from '../lib/club-stats';
import { useWidth } from './stats-forecast';
import styles from './stats-strength.module.css';

interface Spot { team: StatTeam; attack: number; defence: number }
interface Box { left: number; top: number; right: number; bottom: number }

/** «38 % más que la media»: redondeado, porque la estimación no da para más precisión. */
const versus = (value: number) => Math.abs(value) < .5 ? 'como la media' : `${Math.round(Math.abs(value))} % ${value > 0 ? 'más' : 'menos'}`;
const hits = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Mapa de ataque y defensa. Comparar con la media del grupo permite juntar un juvenil y un benjamín. */
export function StrengthMap({ teams, selected, onSelect }: { teams: StatTeam[]; selected: string; onSelect: (id: string) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>(900);
  // El elegido va el último para pintarse encima, y su etiqueta se coloca la primera.
  const spots: Spot[] = [...teams].sort((a, b) => Number(a.id === selected) - Number(b.id === selected)).filter(team => team.strength).map(team => ({ team, attack: (team.strength!.attack - 1) * 100, defence: (1 - team.strength!.defence) * 100 }));
  if (!spots.length) return <p className="empty">Hacen falta más jornadas para medir la fuerza de los equipos.</p>;
  const compact = width < 560, height = compact ? 420 : 520, pad = compact ? 22 : 40;
  // La media (0) siempre se ve, con algo de aire a cada lado; el resto del espacio es para los equipos.
  const domain = (values: number[]) => [Math.min(-30, ...values) - 8, Math.max(30, ...values) + 8];
  const [minX, maxX] = domain(spots.map(spot => spot.attack)), [minY, maxY] = domain(spots.map(spot => spot.defence));
  const x = (value: number) => pad + ((value - minX) / (maxX - minX)) * (width - 2 * pad);
  const y = (value: number) => height - pad - ((value - minY) / (maxY - minY)) * (height - 2 * pad);
  // Etiquetas: se prueba a la derecha, izquierda, arriba y abajo; la que choque se queda en el globo.
  const dots = spots.map((spot): Box => ({ left: x(spot.attack) - 8, right: x(spot.attack) + 8, top: y(spot.defence) - 8, bottom: y(spot.defence) + 8 }));
  const corners: Box[] = [{ left: 0, right: compact ? 130 : 210, top: 0, bottom: 40 }, { left: width - (compact ? 130 : 210), right: width, top: 0, bottom: 40 }, { left: 0, right: compact ? 130 : 210, top: height - 40, bottom: height }, { left: width - (compact ? 130 : 210), right: width, top: height - 40, bottom: height }];
  const placed: Box[] = [];
  const labels = spots.map((_, position) => {
    const index = spots.length - 1 - position, spot = spots[index];
    const w = spot.team.name.length * 7.1 + 4, h = 16, cx = x(spot.attack), cy = y(spot.defence);
    const options: { box: Box; anchor: 'start' | 'end' | 'middle'; tx: number; ty: number }[] = [
      { box: { left: cx + 11, right: cx + 11 + w, top: cy - h / 2, bottom: cy + h / 2 }, anchor: 'start', tx: cx + 12, ty: cy + 4 },
      { box: { left: cx - 11 - w, right: cx - 11, top: cy - h / 2, bottom: cy + h / 2 }, anchor: 'end', tx: cx - 12, ty: cy + 4 },
      { box: { left: cx - w / 2, right: cx + w / 2, top: cy - 27, bottom: cy - 11 }, anchor: 'middle', tx: cx, ty: cy - 14 },
      { box: { left: cx - w / 2, right: cx + w / 2, top: cy + 11, bottom: cy + 27 }, anchor: 'middle', tx: cx, ty: cy + 23 },
    ];
    const fits = options.find(({ box }) => box.left > 2 && box.right < width - 2 && box.top > 2 && box.bottom < height - 2
      && !placed.some(other => hits(box, other)) && !corners.some(other => hits(box, other)) && !dots.some((dot, other) => other !== index && hits(box, dot)));
    // La del elegido se pone siempre, aunque roce otro punto.
    const label = fits ?? (spot.team.id === selected ? options[2] : undefined);
    if (label) placed.push(label.box);
    return label;
  }).reverse();
  const top = (value: (spot: Spot) => number) => [...spots].filter(spot => value(spot) >= .5).sort((a, b) => value(b) - value(a)).slice(0, 3);
  const quadrant = (words: [string, string], tx: number, ty: number, anchor: 'start' | 'end') => <text className={styles.corner} x={tx} y={ty} textAnchor={anchor}>{compact ? words[0] : words.join(' ')}</text>;
  return <div className={styles.layout}>
    <div ref={ref} className={styles.map}>
      <svg width={width} height={height} role="group" aria-label="Ataque y defensa de cada equipo frente a la media de su grupo">
        <rect className={styles.good} x={x(0)} y={0} width={width - x(0)} height={y(0)} />
        <line className={styles.axis} x1={0} x2={width} y1={y(0)} y2={y(0)} /><line className={styles.axis} x1={x(0)} x2={x(0)} y1={0} y2={height} />
        {quadrant(['Defiende bien', 'y marca poco'], 12, 24, 'start')}{quadrant(['Domina', 'en las dos áreas'], width - 12, 24, 'end')}
        {quadrant(['Por mejorar', 'en las dos áreas'], 12, height - 14, 'start')}{quadrant(['Marca mucho', 'y encaja mucho'], width - 12, height - 14, 'end')}
        {!compact && <><text className={styles.mean} x={width - 12} y={y(0) - 8} textAnchor="end">marca más →</text><text className={styles.mean} x={x(0) - 8} y={62} textAnchor="end">encaja menos ↑</text></>}
        {spots.map((spot, index) => <g key={spot.team.id} className={styles.spot} role="button" tabIndex={0} aria-pressed={selected === spot.team.id}
          aria-label={`${spot.team.name}: marca ${versus(spot.attack)} y encaja ${versus(-spot.defence)}`}
          data-tip={`${spot.team.name}\nMarca: ${versus(spot.attack)}\nEncaja: ${versus(-spot.defence)}`}
          onClick={() => onSelect(spot.team.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(spot.team.id); } }}>
          <circle cx={x(spot.attack)} cy={y(spot.defence)} r={15} fill="transparent" /><circle className={styles.dot} cx={x(spot.attack)} cy={y(spot.defence)} r={7} />
          {labels[index] && <text x={labels[index]!.tx} y={labels[index]!.ty} textAnchor={labels[index]!.anchor}>{spot.team.name}</text>}
        </g>)}
      </svg>
    </div>
    <div className={styles.tops}>
      {[{ title: 'Mejores ataques', note: 'goles marcados', list: top(spot => spot.attack), value: (spot: Spot) => spot.attack }, { title: 'Mejores defensas', note: 'goles encajados', list: top(spot => spot.defence), value: (spot: Spot) => -spot.defence }].map(({ title, note, list, value }) =>
        list.length > 0 && <section key={title}><h3>{title}</h3><ol>{list.map(spot => <li key={spot.team.id}><Link href={`/equipos/${spot.team.id}`}>{spot.team.name}</Link><b>{versus(value(spot))}</b><small>{note}</small></li>)}</ol></section>)}
    </div>
  </div>;
}
