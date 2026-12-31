import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { PGLITE_ACTIVO } from './dev-pglite';
import { paginaInicial, puedeVer, type Rol } from './roles';
import { perfilLocal, rpc } from './rpc';
import { supabaseConfigurado, supabaseUsuario } from './supabase';

export interface Sesion {
  email: string;
  roles: Rol[];
  staff: { id: string; nombre: string } | null;
  familia: { id: string; nombre: string; tutor: string } | null;
  local: boolean;
}

export const gestionDisponible = () => PGLITE_ACTIVO || supabaseConfigurado();

/** Usuario actual con sus roles y su familia. null sin sesión. Enlaza la cuenta la primera vez. */
export const obtenerSesion = cache(async (): Promise<Sesion | null> => {
  if (PGLITE_ACTIVO) {
    if (!(await perfilLocal())) return null;
  } else {
    const supabase = await supabaseUsuario();
    if (!supabase) return null;
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) return null;
  }
  const { data } = await rpc<Omit<Sesion, 'local'>>('retuerto_yo');
  return data ? { ...data, roles: data.roles ?? [], local: PGLITE_ACTIVO } : null;
});

/** Para páginas del panel: exige sesión de staff y permiso para la sección. */
export async function exigirSeccion(href: string): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect(`/acceso?next=${encodeURIComponent(href)}`);
  if (!sesion.roles.length) redirect(sesion.familia ? '/mi-club' : '/acceso?error=sin-acceso');
  if (!puedeVer(sesion.roles, href)) redirect(href === '/gestion' ? paginaInicial(sesion.roles) : `${paginaInicial(sesion.roles)}?aviso=sin-permiso`);
  return sesion;
}

/** Para el portal: exige sesión vinculada a una familia. */
export async function exigirFamilia(href = '/mi-club'): Promise<Sesion & { familia: NonNullable<Sesion['familia']> }> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect(`/acceso?next=${encodeURIComponent(href)}`);
  if (!sesion.familia) redirect(sesion.roles.length ? '/gestion' : '/acceso?error=sin-familia');
  return sesion as Sesion & { familia: NonNullable<Sesion['familia']> };
}
