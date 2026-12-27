import styles from '@/components/gestion/carga.module.css';

/** Se ve al instante al cambiar de sección mientras el servidor prepara los datos. */
export default function Cargando() {
  return <div className={styles.carga} aria-busy="true" aria-live="polite">
    <span className={styles.oculto}>Cargando…</span>
    <div className={styles.titulo} />
    <div className={styles.sub} />
    <div className={styles.kpis}>{[0, 1, 2, 3].map(i => <div key={i} className={styles.bloque} />)}</div>
    <div className={styles.cuerpo}><div className={styles.bloque} /><div className={styles.bloque} /></div>
  </div>;
}
