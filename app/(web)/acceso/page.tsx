import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarHeart, CreditCard, FlaskConical, IdCard, KeyRound, LayoutDashboard, Ticket, TriangleAlert } from 'lucide-react';
import { AccesoForm } from '@/components/gestion/acceso-form';
import { BotonSalir, RecordarSesion } from '@/components/gestion/portal/sesion';
import ui from '@/components/gestion/ui.module.css';
import { clubContact } from '@/lib/club-info';
import { entrarLocal } from '@/lib/gestion/acciones';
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
  return <>
    <div className="page-intro"><div><h1>Acceso</h1><p>Entra en Mi club o en el panel de gestión del club.</p></div></div>
    <div className={styles.wrap}>
    <RecordarSesion familia={sesion?.familia?.nombre ?? ''} />
    {process.env.RETUERTO_PORTAL_DEMO === '1' && <section className={ui.card}>
      <h2 className={ui.sectionTitle}>Prueba Mi club sin iniciar sesión</h2>
      <p className={ui.muted}>Explora el portal de una familia ficticia. No necesitas cuenta y ninguna gestión se envía al club.</p>
      <div className={ui.actions}><Link className={ui.btn} href="/mi-club-demo"><FlaskConical size={17} aria-hidden />Entrar en modo demostración</Link></div>
    </section>}
    {error && ERRORES[error] && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{ERRORES[error]}</p>}

    {sesion ? <section className={ui.card}>
      <p className={ui.sectionTitle}>Has entrado como {sesion.staff?.nombre ?? sesion.familia?.tutor ?? sesion.email}</p>
      <div className={ui.actions} style={{ marginTop: 12 }}>
        {sesion.roles.length > 0 && <Link className={ui.btn} href="/gestion">Ir al panel de gestión</Link>}
        {sesion.familia && <Link className={sesion.roles.length ? ui.btnSec : ui.btn} href="/mi-club">Ir a Mi club</Link>}
        {!sesion.local && <Link className={ui.btnGhost} href="/acceso/contrasena"><KeyRound size={16} aria-hidden />Cambiar contraseña</Link>}
        <BotonSalir className={ui.btnGhost} />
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
    </section> : gestionDisponible() ? <div className={styles.split}>
      <section className={`${ui.card} ${styles.form}`} aria-label="Entrar">
                <AccesoForm next={next} contacto={clubContact} />
      </section>
      <aside className={styles.info} aria-label="Qué puedes hacer">
        <div>
          <p className={styles.infoTitle}>Familias y socios</p>
          <ul className={styles.infoList}>
            <li><CalendarHeart size={18} aria-hidden />Citas con el fisio</li>
            <li><Ticket size={18} aria-hidden />Reservas de lotería</li>
            <li><IdCard size={18} aria-hidden />Carnet de socio</li>
            <li><CreditCard size={18} aria-hidden />Pagos e inscripciones</li>
          </ul>
        </div>
        <div>
          <p className={styles.infoTitle}>Personal del club</p>
          <ul className={styles.infoList}>
            <li><LayoutDashboard size={18} aria-hidden />Panel de gestión según tu función</li>
          </ul>
        </div>
      </aside>
    </div> : <p className={ui.notice}><TriangleAlert size={18} aria-hidden />El acceso de familias y staff estará disponible muy pronto.</p>}
    </div>
  </>;
}
