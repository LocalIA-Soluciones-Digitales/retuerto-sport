import type { LucideIcon } from 'lucide-react';
import k from './kit.module.css';
import { conColor } from './color';

export interface Kpi { texto: string; valor: React.ReactNode; nota?: React.ReactNode; color: string; Icono: LucideIcon; alerta?: boolean }

/** Tira de cifras de una sección. */
export function Kpis({ items }: { items: Kpi[] }) {
  return <dl className={k.tira}>{items.map(x => <div key={x.texto} style={conColor(x.color)} data-alerta={x.alerta || undefined}>
    <span className={k.tiraIcono}><x.Icono size={20} aria-hidden /></span>
    <dt>{x.texto}</dt><dd>{x.valor}</dd>{x.nota && <dd className={k.tiraNota}>{x.nota}</dd>}
  </div>)}</dl>;
}
