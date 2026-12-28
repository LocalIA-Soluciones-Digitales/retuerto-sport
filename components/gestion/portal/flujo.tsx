import type { ReactNode } from 'react';
import { Check, CircleCheck, Clock } from 'lucide-react';
import styles from './flujo.module.css';

export function Progreso({ pasos, actual, terminado = false }: { pasos: string[]; actual: number; terminado?: boolean }) {
  return <ol className={styles.progreso} aria-label="Progreso de la gestión">
    {pasos.map((nombre, i) => <li key={nombre} data-completo={terminado || i < actual || undefined} aria-current={!terminado && i === actual ? 'step' : undefined}>
      <span>{terminado || i < actual ? <Check size={16} aria-hidden /> : i + 1}</span><strong>{nombre}</strong>
    </li>)}
  </ol>;
}

export function ResumenGestion({ titulo, datos, children }: { titulo: string; datos: { etiqueta: string; valor: ReactNode }[]; children?: ReactNode }) {
  return <section className={styles.resumen}>
    <h3>{titulo}</h3>
    <dl>{datos.map(d => <div key={d.etiqueta}><dt>{d.etiqueta}</dt><dd>{d.valor}</dd></div>)}</dl>
    {children}
  </section>;
}

export function ResultadoGestion({ titulo, detalle, datos, children, pendiente = false }: { titulo: string; detalle: string; datos?: { etiqueta: string; valor: ReactNode }[]; children?: ReactNode; pendiente?: boolean }) {
  const Icono = pendiente ? Clock : CircleCheck;
  return <section className={styles.resultado} data-pendiente={pendiente || undefined}>
    <div className={styles.resultadoIcono}><Icono size={32} aria-hidden /></div>
    <div role="status"><h3>{titulo}</h3><p>{detalle}</p></div>
    {!!datos?.length && <dl className={styles.resultadoDatos}>{datos.map(d => <div key={d.etiqueta}><dt>{d.etiqueta}</dt><dd>{d.valor}</dd></div>)}</dl>}
    {children && <div className={styles.resultadoAcciones}>{children}</div>}
  </section>;
}
