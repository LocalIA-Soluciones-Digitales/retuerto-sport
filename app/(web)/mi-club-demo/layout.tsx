import type { Metadata } from 'next';
import Link from 'next/link';
import { FlaskConical, ArrowLeft } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Crest } from '@/components/players';
import { CampanaNotificaciones, NotificacionesDemoProvider } from '@/components/gestion/portal/notificaciones';
import { demoNotificaciones } from '@/components/gestion/portal/demo-notificaciones';
import { Subnav } from '@/components/gestion/portal/subnav';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';

export const metadata: Metadata = { title: { default: 'Mi club · Demostración', template: '%s · Demostración' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  if (process.env.RETUERTO_PORTAL_DEMO !== '1') notFound();
  return <NotificacionesDemoProvider><div className={styles.portal}>
    <p className={`${ui.notice} ${styles.avisoDemo}`}><FlaskConical size={18} aria-hidden /><span><strong>Modo demostración.</strong> Datos ficticios; no se guardan cambios reales.</span></p>
    <header className={styles.banda}>
      <div className={styles.bandaIdentidad}><Crest name="Retuerto Sport" club size={45} /><div className={styles.bandaTexto}>
        <p className={styles.bandaKicker}><FlaskConical size={13} aria-hidden />Mi club · demostración</p>
        <p className={styles.bandaFamilia}>Familia de ejemplo</p>
      </div></div>
      <div className={styles.bandaAcciones}><CampanaNotificaciones nuevas={demoNotificaciones().filter(n => !n.leida).length} demo /><Link className={styles.bandaBoton} href="/acceso"><ArrowLeft size={15} aria-hidden /><span>Salir</span></Link></div>
      <Subnav pendientes={2} demo />
    </header>
    <div className={styles.contenido}>{children}</div>
  </div></NotificacionesDemoProvider>;
}
