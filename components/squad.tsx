import Link from 'next/link';
import type { PlayerStat } from '../lib/models';
import { playerUrl } from '../lib/players';
import { groupByPosition } from '../lib/positions';
import styles from './squad.module.css';

const particles = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

/** «Nombre» y «Apellidos»: las actas dan nombre y dos apellidos (con partículas, si las hay). */
function splitName(name: string) {
  const words = name.split(' ').filter(Boolean);
  if (words.length < 3) return { first: words[0] ?? name, last: words.slice(1).join(' ') };
  let cut = words.length - 2;
  while (cut > 1 && particles.has(words[cut - 1].toLowerCase())) cut--;
  return { first: words.slice(0, cut).join(' '), last: words.slice(cut).join(' ') };
}

function Silhouette() {
  return <svg className={styles.silhouette} viewBox="0 0 100 120" aria-hidden>
    <circle cx="50" cy="42" r="21" />
    <path d="M8 120c2-27 19-44 42-44s40 17 42 44z" />
  </svg>;
}

function SquadCard({ stat, photo }: { stat: PlayerStat; photo?: string }) {
  const { first, last } = splitName(stat.name);
  const played = stat.starts + stat.subIn;
  return <Link href={`${playerUrl(stat.playerId)}?equipo=${encodeURIComponent(stat.teamId)}`} className={styles.card} aria-label={`${stat.name}${stat.number !== undefined ? `, dorsal ${stat.number}` : ''}`}>
    <span className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element -- fotos propias ya recortadas */}
      {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <Silhouette />}
      {stat.number !== undefined && <span className={styles.number}>{stat.number}</span>}
    </span>
    <span className={styles.body}>
      <span className={styles.first}>{first}</span>
      <strong className={styles.last}>{last || first}</strong>
      <span className={styles.stats}>
        <span><b>{played}</b> PJ</span>
        <span className={styles.minutes}><b>{stat.minutes}</b> min</span>
        <span><b>{stat.goals}</b> gol</span>
      </span>
    </span>
  </Link>;
}

/** Plantilla del equipo en cromos, por puestos y por dorsal. */
export function Squad({ players, photos = {} }: { players: PlayerStat[]; photos?: Record<string, string> }) {
  if (!players.length) return <p className="empty">Las estadísticas de los jugadores aparecerán cuando se sincronicen las actas de los partidos.</p>;
  const byNumber = [...players].sort((a, b) => (a.number ?? 99) - (b.number ?? 99) || a.name.localeCompare(b.name, 'es'));
  return <div className={styles.squad}>{groupByPosition(byNumber).map(group => <section key={group.id} className={styles.group} aria-labelledby={`puesto-${group.id}`}>
    <h3 id={`puesto-${group.id}`} className={styles.groupTitle}>{group.label}<span>{group.players.length}</span></h3>
    <div className={styles.grid}>{group.players.map(stat => <SquadCard key={stat.playerId} stat={stat} photo={photos[stat.playerId]} />)}</div>
  </section>)}</div>;
}
