import type { Metadata } from 'next';
import Link from 'next/link';
import { FlaskConical, LogOut, TriangleAlert } from 'lucide-react';
import { AccesoForm } from '@/components/gestion/acceso-form';
import ui from '@/components/gestion/ui.module.css';
import { entrarLocal, salir } from '@/lib/gestion/acciones';
import { PERFILES_LOCALES, PGLITE_ACTIVO } from '@/lib/gestion/dev-pglite';
import { gestionDisponible, obtenerSesion } from '@/lib/gestion/sesion';
import styles from './acceso.module.css';

export const metadata: Metadata = { title: 'Acceso', robots: { index: false } };
export const dynamic = 'force-dynamic';

const ERRORES: Record<string, string> = {
  enlace: 'El enlace ha caducado o ya se usó. Pide uno nuevo.',
  configuracion: 'El acceso todavía no está configurado.',
  'sin-acceso': 'Tu email no está dado de alta en el club. Pide a secretaría que te añada como familia o como staff.',
  'sin-familia': 'Tu email no está vinculado a ninguna familia. Pide a secretaría que lo añada como tutor.',
};

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function Acceso({ searchParams }: Props) {
  const { next = '', error } = await searchParams;
  const sesion = await obtenerSesion();
  return <div className={styles.wrap}>
    <div className="page-intro"><div><h1>Acceso</h1><p>Familias: citas con fisio, lotería, pagos e inscripciones. Staff del club: panel de gestión.</p></div></div>
    {error && ERRORES[error] && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{ERRORES[error]}</p>}

    {sesion ? <section className={ui.card}>
      <p className={ui.sectionTitle}>Has entrado como {sesion.staff?.nombre ?? sesion.familia?.tutor ?? sesion.email}</p>
      <div className={ui.actions} style={{ marginTop: 12 }}>
        {sesion.roles.length > 0 && <Link className={ui.btn} href="/gestion">Ir al panel de gestión</Link>}
        {sesion.familia && <Link className={sesion.roles.length ? ui.btnSec : ui.btn} href="/mi-club">Ir a Mi club</Link>}
        <form action={salir}><button className={ui.btnGhost}><LogOut size={16} aria-hidden />Salir</button></form>
      </div>
    </section> : PGLITE_ACTIVO ? <section className={ui.section}>
      <p className={ui.notice}><FlaskConical size={18} aria-hidden /><span><strong>Backend local de pruebas.</strong> Datos ficticios en memoria; se pierden al reiniciar. Elige un perfil para ver lo que ve cada persona.</span></p>
      <div className={ui.grid}>
        {PERFILES_LOCALES.map(p => <form key={p.clave} action={entrarLocal}>
          <input type="hidden" name="perfil" value={p.clave} />
          <input type="hidden" name="next" value={next} />
          <button className={`${ui.cardFlat} ${styles.perfil}`}><strong>{p.nombre}</strong><span>{p.detalle}</span></button>
        </form>)}
      </div>
    </section> : gestionDisponible() ? <section className={`${ui.card} ${styles.form}`}>
      <AccesoForm next={next} />
    </section> : <p className={ui.notice}><TriangleAlert size={18} aria-hidden />El acceso de familias y staff estará disponible muy pronto.</p>}
  </div>;
}
