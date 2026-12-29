import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PlayerStat, Team } from '../lib/models';
import { playerUrl, type ClubPlayer } from '../lib/players';
import { crestFor } from '../lib/crests';
import { groupByPosition } from '../lib/positions';

/** Escudo propio, recortado igual que los de los rivales (código de club FVF 1061). */
const clubCrest = crestFor('Retuerto Sport');

export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();

/** Escudo genérico con iniciales y un color estable para cada nombre. */
export function Crest({ name, club = false, size = 38 }: { name: string; club?: boolean; size?: number }) {
  const image = club ? clubCrest : crestFor(name);
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- escudos ya recortados y optimizados (webp de 256 px)
    return <img src={image} className="crest-img" width={size} height={size} alt="" aria-hidden loading="lazy" decoding="async" />;
  }
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  const letters = name.replace(/["'.]/g, '').split(' ').filter(word => word.length > 2 || /^[A-Z0-9]+$/.test(word)).slice(0, 2).map(word => word[0]).join('').toUpperCase() || name.slice(0, 2).toUpperCase();
  return <span className={club ? 'crest crest-club' : 'crest'} style={{ width: size, height: size, ...(club ? {} : { '--crest-hue': hue } as React.CSSProperties) }} aria-hidden>{club ? 'RS' : letters}</span>;
}

export function Dorsal({ number, size = 'md' }: { number?: number; size?: 'md' | 'lg' }) {
  return <span className={`dorsal dorsal-${size}`} aria-label={number !== undefined ? `Dorsal ${number}` : undefined}>{number ?? '–'}</span>;
}

export function PlayerCard({ stat }: { stat: PlayerStat }) {
  const played = stat.starts + stat.subIn;
  return <Link href={playerUrl(stat.playerId)} className="player-card">
    <Dorsal number={stat.number} />
    <span className="player-card-body">
      <strong>{stat.name}</strong>
      <span className="player-card-stats">
        <span><b>{played}</b> PJ</span><span><b>{stat.minutes}</b> min</span><span><b>{stat.goals}</b> goles</span>
        {stat.yellow > 0 && <span className="card yellow" title="Amarillas">{stat.yellow}</span>}
        {stat.red > 0 && <span className="card red" title="Rojas">{stat.red}</span>}
      </span>
    </span>
    <ArrowRight size={16} className="chevron" aria-hidden />
  </Link>;
}

export function Roster({ players }: { players: PlayerStat[] }) {
  if (!players.length) return <p className="empty">Las estadísticas de los jugadores aparecerán cuando se sincronicen las actas de los partidos.</p>;
  const byNumber = [...players].sort((a, b) => (a.number ?? 99) - (b.number ?? 99) || a.name.localeCompare(b.name, 'es'));
  return <div className="roster-groups">{groupByPosition(byNumber).map(group => <section key={group.id} className="roster-group" aria-labelledby={`puesto-${group.id}`}>
    <h3 id={`puesto-${group.id}`} className="roster-group-title">{group.label} <span>{group.players.length}</span></h3>
    <div className="roster">{group.players.map(stat => <PlayerCard key={stat.playerId} stat={stat} />)}</div>
  </section>)}</div>;
}

export function LeaderCards({ items }: { items: { label: string; player?: { id: string; name: string; number?: number }; value: string; unit: string }[] }) {
  const visible = items.filter(item => item.player);
  if (!visible.length) return null;
  return <div className="leader-cards">{visible.map(item => <Link key={item.label} href={playerUrl(item.player!.id)} className="leader-card">
    <span className="leader-label">{item.label}</span>
    <span className="leader-value">{item.value}<small> {item.unit}</small></span>
    <span className="leader-name"><Dorsal number={item.player!.number} /> {item.player!.name}</span>
  </Link>)}</div>;
}

export function teamLeaders(players: PlayerStat[]) {
  const top = (pick: (stat: PlayerStat) => number) => [...players].filter(stat => pick(stat) > 0).sort((a, b) => pick(b) - pick(a))[0];
  const asPlayer = (stat?: PlayerStat) => stat && { id: stat.playerId, name: stat.name, number: stat.number };
  const scorer = top(stat => stat.goals);
  const minutes = top(stat => stat.minutes);
  const starts = top(stat => stat.starts);
  const sub = top(stat => stat.subIn);
  return [
    { label: 'Máximo goleador', player: asPlayer(scorer), value: String(scorer?.goals ?? 0), unit: 'goles' },
    { label: 'Más minutos', player: asPlayer(minutes), value: String(minutes?.minutes ?? 0), unit: 'min' },
    { label: 'Más titularidades', player: asPlayer(starts), value: String(starts?.starts ?? 0), unit: 'partidos' },
    { label: 'Revulsivo', player: asPlayer(sub), value: String(sub?.subIn ?? 0), unit: 'entradas' },
  ];
}

/** Barras horizontales sencillas (CSS), accesibles como lista. */
export function Bars({ items, max, unit = '' }: { items: { label: string; value: number }[]; max?: number; unit?: string }) {
  const top = max ?? Math.max(1, ...items.map(item => item.value));
  return <ul className="bars">{items.map(item => <li key={item.label}>
    <span className="bar-label">{item.label}</span>
    <span className="bar-track"><span className="bar-fill" style={{ width: `${(item.value / top) * 100}%` }} /></span>
    <span className="bar-value">{item.value}{unit}</span>
  </li>)}</ul>;
}

export function PlayerMini({ player }: { player: ClubPlayer }) {
  return <Link href={playerUrl(player.id)} className="player-mini"><Dorsal number={player.number} /><span><strong>{player.name}</strong><small>{player.teams.map((team: Team) => team.name).join(' · ')}</small></span></Link>;
}
