import type { Metadata } from 'next';
import Link from 'next/link';
import { KeyRound, LayoutDashboard, LockKeyhole } from 'lucide-react';
import { VincularAvisos } from '@/components/avisos';
import { Crest } from '@/components/players';
import { CampanaNotificaciones } from "@/components/gestion/portal/notificaciones";
import { portalInicio, portalPagos } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import { BotonSalir, RecordarSesion } from '@/components/gestion/portal/sesion';
import { Subnav } from '@/components/gestion/portal/subnav';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: { default: 'Mi club', template: '%s · Mi club | Retuerto Sport' }, robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * Zona privada de cada familia. Una franja propia (oscura, con el nombre de la familia) deja claro
 * que ya no es la web pública; debajo, las secciones como pestañas grandes con icono.
 */
export default async function MiClubLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const sesion = await exigirFamilia();
  const [pagos, inicio] = await Promise.all([portalPagos(), portalInicio()]);
  const pendientes = pagos?.cargos.filter(c => c.estado === 'pendiente').length ?? 0;
  return <div className={styles.portal} data-solo-familia={!sesion.roles.length || undefined}>
    <RecordarSesion familia={sesion.familia.nombre} />
    <VincularAvisos />
    <header className={styles.banda}>
      <div className={styles.bandaIdentidad}><Crest name="Retuerto Sport" club size={45} /><div className={styles.bandaTexto}>
        <p className={styles.bandaKicker}><LockKeyhole size={13} aria-hidden />Mi club · zona privada</p>
        <p className={styles.bandaFamilia}>{sesion.familia.nombre}</p>
      </div></div>
      <div className={styles.bandaAcciones}>
        <CampanaNotificaciones nuevas={inicio?.notificaciones.filter(n => !n.leida).length ?? 0} />
        {sesion.roles.length > 0 && <Link className={styles.bandaBoton} href="/gestion"><LayoutDashboard size={15} aria-hidden />Panel de gestión</Link>}
        {!sesion.local && <Link className={styles.bandaBoton} href="/acceso/contrasena" aria-label="Cambiar contraseña" title="Cambiar contraseña"><KeyRound size={15} aria-hidden /></Link>}
        <BotonSalir className={styles.bandaBoton} />
      </div>
      <Subnav pendientes={pendientes} />
    </header>
    <div className={styles.contenido}>{children}</div>
  </div>;
}
