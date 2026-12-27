import type { Metadata } from 'next';
import Link from 'next/link';
import { LayoutDashboard, LogOut } from 'lucide-react';
import { portalPagos } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import { Subnav } from '@/components/gestion/portal/subnav';
import ui from '@/components/gestion/ui.module.css';
import { salir } from '@/lib/gestion/acciones';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: { default: 'Mi club', template: '%s · Mi club | Retuerto Sport' }, robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function MiClubLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const sesion = await exigirFamilia();
  const pagos = await portalPagos();
  const pendientes = pagos?.cargos.filter(c => c.estado === 'pendiente').length ?? 0;
  return <div className={styles.portal}>
    <div className={styles.cabecera}>
      <p className={styles.familia}>Mi club · <strong>{sesion.familia.nombre}</strong></p>
      <div className={styles.cabeceraLinks}>
        {sesion.roles.length > 0 && <Link className={`${ui.btnGhost} ${ui.small}`} href="/gestion"><LayoutDashboard size={15} aria-hidden />Panel de gestión</Link>}
        <form action={salir}><button className={`${ui.btnGhost} ${ui.small}`}><LogOut size={15} aria-hidden />Salir</button></form>
      </div>
    </div>
    <Subnav pendientes={pendientes} />
    {children}
  </div>;
}
