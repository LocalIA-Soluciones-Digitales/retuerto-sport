import type { Metadata } from 'next';
import { AbrirEnlace } from '@/components/gestion/abrir-enlace';
import styles from '../acceso.module.css';

export const metadata: Metadata = { title: 'Entrando', robots: { index: false } };

/** Vuelta de los enlaces del correo. Los tokens llegan tras la almohadilla: solo los ve el navegador. */
export default function Bienvenida() {
  return <>
    <div className="page-intro"><div><h1>Un momento</h1><p>Estamos comprobando tu enlace.</p></div></div>
    <div className={styles.wrap}><AbrirEnlace /></div>
  </>;
}
