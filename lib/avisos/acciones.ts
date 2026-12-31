'use server';

import { PGLITE_ACTIVO } from '../gestion/dev-pglite';
import { mensajeError, perfilLocal, rpcServicio } from '../gestion/rpc';
import { obtenerSesion } from '../gestion/sesion';
import { supabaseUsuario } from '../gestion/supabase';
import { clavePublica } from './enviar';
import { endpointValido, limpiarPreferencias, suscripcionValida, type Preferencias, type Suscripcion } from './tipos';

// Activar, cambiar y quitar los avisos de este dispositivo. La dirección de envío del navegador
// (endpoint) es secreta y larga: quien la tiene es el propio dispositivo.

export interface EstadoAvisos {
  /** Clave pública para suscribirse; null si los avisos no están configurados. */
  clave: string | null;
  familia: boolean;
  staff: boolean;
  fisio: boolean;
  preferencias: Preferencias | null;
}

/** Id del usuario con la sesión verificada, o null. */
async function usuario(): Promise<string | null> {
  if (PGLITE_ACTIVO) return (await perfilLocal())?.uid ?? null;
  const { data } = await (await supabaseUsuario())?.auth.getClaims() ?? {};
  return data?.claims?.sub ?? null;
}

/** Cuenta con ficha en el club. El proyecto de Supabase es compartido: no basta con tener sesión. */
async function cuentaDelClub() {
  const sesion = await obtenerSesion().catch(() => null);
  return sesion && (sesion.familia || sesion.staff) ? { sesion, id: await usuario() } : null;
}

export async function estadoAvisos(endpoint: string | null): Promise<EstadoAvisos> {
  const clave = clavePublica();
  if (!clave) return { clave: null, familia: false, staff: false, fisio: false, preferencias: null };
  const [cuenta, guardadas] = await Promise.all([
    cuentaDelClub(),
    endpointValido(endpoint) ? rpcServicio<Preferencias>('retuerto_servicio_push_leer', { p_endpoint: endpoint }) : null,
  ]);
  return {
    clave,
    familia: Boolean(cuenta?.sesion.familia), staff: Boolean(cuenta?.sesion.staff),
    fisio: Boolean(cuenta?.sesion.staff && cuenta.sesion.roles.includes('fisio')),
    preferencias: guardadas?.data ?? null,
  };
}

export async function guardarAvisos(suscripcion: Suscripcion, preferencias: Partial<Preferencias>, anterior: string | null = null): Promise<{ ok: boolean; preferencias?: Preferencias; error?: string }> {
  if (!clavePublica()) return { ok: false, error: 'Los avisos todavía no están activos.' };
  if (!suscripcionValida(suscripcion)) return { ok: false, error: 'Este navegador no es compatible con los avisos.' };
  const cuenta = await cuentaDelClub();
  const { data, error } = await rpcServicio<Preferencias>('retuerto_servicio_push_guardar', {
    p_endpoint: suscripcion.endpoint, p_clave: suscripcion.p256dh, p_auth: suscripcion.auth,
    p_user: cuenta?.id ?? null, p_preferencias: limpiarPreferencias(preferencias), p_anterior: endpointValido(anterior) ? anterior : null,
  });
  if (error || !data) {
    console.error('[avisos] guardar', error?.code, error?.message);
    return { ok: false, error: error?.code === '54000' ? mensajeError(error) : 'No se han podido guardar los avisos. Inténtalo de nuevo.' };
  }
  return { ok: true, preferencias: data };
}

export async function quitarAvisos(endpoint: string): Promise<{ ok: boolean }> {
  if (!endpointValido(endpoint)) return { ok: false };
  return { ok: !(await rpcServicio('retuerto_servicio_push_quitar', { p_endpoint: endpoint })).error };
}
