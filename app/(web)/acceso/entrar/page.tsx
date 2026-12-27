import { redirect } from 'next/navigation';
import { obtenerSesion } from '@/lib/gestion/sesion';

export const dynamic = 'force-dynamic';

/** Tras el enlace de acceso: al panel si es staff, al portal si es familia. */
export default async function Entrar() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect('/acceso');
  if (sesion.roles.length) redirect('/gestion');
  if (sesion.familia) redirect('/mi-club');
  redirect('/acceso?error=sin-acceso');
}
