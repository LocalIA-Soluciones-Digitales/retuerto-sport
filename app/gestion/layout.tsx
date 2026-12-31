import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { VincularAvisos } from '@/components/avisos';
import { Shell } from '@/components/gestion/shell';
import { salir } from '@/lib/gestion/acciones';
import { seccionesVisibles } from '@/lib/gestion/roles';
import { gestionDisponible, obtenerSesion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: { default: 'Gestión', template: '%s · Gestión | Retuerto Sport' }, robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function GestionLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!gestionDisponible()) redirect('/acceso?error=configuracion');
  const sesion = await obtenerSesion();
  if (!sesion) redirect('/acceso?next=/gestion');
  if (!sesion.roles.length) redirect(sesion.familia ? '/mi-club' : '/acceso?error=sin-acceso');
  return <Shell secciones={seccionesVisibles(sesion.roles)} nombre={sesion.staff?.nombre ?? sesion.email} roles={sesion.roles}
    familia={Boolean(sesion.familia)} local={sesion.local} salir={salir}><VincularAvisos />{children}</Shell>;
}
