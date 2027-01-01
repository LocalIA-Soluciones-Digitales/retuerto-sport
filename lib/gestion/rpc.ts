import 'server-only';
import { cookies } from 'next/headers';
import { COOKIE_PERFIL, PERFILES_LOCALES, PGLITE_ACTIVO, rpcLocal, type PerfilLocal, type RpcResult } from './dev-pglite';
import { supabaseServicio, supabaseUsuario } from './supabase';

// Único acceso a datos de la gestión del club: RPC public.retuerto_*.
// En producción va contra Supabase con la sesión del usuario (la RLS y las
// comprobaciones de rol de Postgres deciden). Con RETUERTO_PGLITE=1, contra el
// Postgres local en memoria con el perfil de prueba elegido en /acceso.

export type { RpcResult };

export async function perfilLocal(): Promise<PerfilLocal | null> {
  if (!PGLITE_ACTIVO) return null;
  const clave = (await cookies()).get(COOKIE_PERFIL)?.value;
  return PERFILES_LOCALES.find(p => p.clave === clave) ?? null;
}

const SIN_CONFIGURAR: RpcResult<never> = { data: null, error: { message: 'La gestión del club no está configurada (faltan las variables de Supabase).', code: 'CONFIG' } };

/** RPC como el usuario de la sesión actual. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<RpcResult<T>> {
  if (PGLITE_ACTIVO) return rpcLocal<T>(fn, args, await perfilLocal());
  const supabase = await supabaseUsuario();
  if (!supabase) return SIN_CONFIGURAR;
  const { data, error } = await supabase.rpc(fn, args);
  return { data: (data as T) ?? null, error: error ? { message: error.message, code: error.code } : null };
}

/** RPC con service_role: solo el webhook de Stripe, los avisos al móvil y las solicitudes de acceso. */
export async function rpcServicio<T>(fn: string, args: Record<string, unknown> = {}): Promise<RpcResult<T>> {
  if (PGLITE_ACTIVO) return rpcLocal<T>(fn, args, null, 'service_role');
  const supabase = supabaseServicio();
  if (!supabase) return SIN_CONFIGURAR;
  const { data, error } = await supabase.rpc(fn, args);
  return { data: (data as T) ?? null, error: error ? { message: error.message, code: error.code } : null };
}

/** Mensaje de error apto para enseñar a la persona (los de Postgres ya están en castellano). */
export function mensajeError(error: { message: string; code?: string } | null | undefined): string {
  if (!error) return '';
  if (error.code === '42501' && /permission denied/i.test(error.message)) return 'No tienes permiso para esta acción.';
  if (error.code === '23505') return 'Ya existe un registro con esos datos.';
  if (error.code === '23503') return 'No se puede borrar: hay otros datos que dependen de este.';
  if (error.code === '23514' && /violates check constraint/i.test(error.message)) return 'Algún dato no es válido. Revisa el formulario.';
  if (error.code === '22P02' || error.code === '22007' || error.code === '22008') return 'Algún dato no tiene el formato correcto.';
  return error.message;
}
