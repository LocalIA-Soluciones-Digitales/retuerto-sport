import { StatDetail, MatchStatRow, StatRows } from './stat-detail';
import type { appearanceRows } from '../lib/players';
import { appearanceValue, type PlayerMetric } from '../lib/chart-details';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './player-profile.module.css';

const names = {played:'Partidos jugados',minutes:'Minutos jugados',goals:'Goles de la temporada',starts:'Titularidades',called:'Convocatorias',yellow:'Tarjetas amarillas',red:'Tarjetas rojas'};
export function PlayerStatDetail({rows, metric, children, total}: {rows: ReturnType<typeof appearanceRows>; metric: PlayerMetric; children: ReactNode; total: number}) {
  const selected = rows.filter(r => appearanceValue(r.appearance, metric)>0);
  return <StatDetail className={styles.metricButton} label={`Consultar ${names[metric].toLowerCase()}`} title={names[metric]} summary={`${total.toLocaleString('es-ES')} · ${selected.length} actas con datos`} trigger={<>{children}<ChevronRight size={13} className={styles.metricArrow} aria-hidden/></>}>
    {selected.length ? <StatRows>{selected.map(({appearance:a,match,team}) => {
      const value=appearanceValue(a,metric);
      const detail=metric==='minutes' ? `${value} min` : metric==='goals' ? `${value} ${value===1?'gol':'goles'}${a.goalMinutes.length ? ' · '+a.goalMinutes.map(m=>m+'′').join(', ') : ''}` : metric==='yellow'||metric==='red' ? `${value} ${metric==='yellow'?'amarilla':'roja'}${value===1?'':'s'}` : a.started?'Titular':a.minutes>0?'Suplente':'Sin jugar';
      return <MatchStatRow key={`${team?.id}-${a.matchId}`} match={match} context={team?.name} detail={detail}/>;
    })}</StatRows> : <p className="empty">No hay actas con esta estadística.</p>}
    {metric==='minutes' && <p className="note">Minutos aproximados según las actas.</p>}
    {selected.reduce((sum,r)=>sum+appearanceValue(r.appearance,metric),0)!==total && <p className="note">El detalle de las actas disponibles puede no coincidir con el total.</p>}
  </StatDetail>;
}
