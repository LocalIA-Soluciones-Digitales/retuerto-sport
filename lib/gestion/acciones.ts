'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { enviarDespues } from '../avisos/enviar';
import { endpointValido } from '../avisos/tipos';
import { COOKIE_PERFIL, PERFILES_LOCALES, PGLITE_ACTIVO } from './dev-pglite';
import { RECURSOS } from './recursos';
import { mensajeError, rpc, rpcServicio } from './rpc';
import { supabaseUsuario } from './supabase';

// Acciones de servidor del panel y del portal. Todas llaman a Postgres con la
// sesión de quien las usa: los permisos los comprueba la base de datos.

export interface Resultado<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

const TABLAS = new Set<string>([...Object.values(RECURSOS).map(r => r.tabla), 'fisio_citas', 'fisio_notas', 'fisio_fichas', 'espacio_reservas', 'entrenamientos', 'asistencia', 'tienda_lineas']);

// Lo que puede generar avisos al móvil (los encolan los triggers de la base de datos).
const TABLAS_CON_AVISOS = new Set(['fisio_citas', 'avisos', 'cargos']);
const ACCIONES_CON_AVISOS = /_(reservar|cancelar|repetir)_cita$|_avisar_lesion$/;

async function llamar<T>(fn: string, args: Record<string, unknown>): Promise<Resultado<T>> {
  const { data, error } = await rpc<T>(fn, args);
  return error ? { ok: false, error: mensajeError(error) } : { ok: true, data: data as T };
}

export async function listarRecurso<T = Record<string, unknown>>(tabla: string, filtros: Record<string, unknown> = {}): Promise<Resultado<T[]>> {
  if (!TABLAS.has(tabla)) return { ok: false, error: 'Sección no válida' };
  return llamar<T[]>('retuerto_admin_listar', { p_tabla: tabla, p_filtros: filtros });
}

export async function guardarRecurso<T = Record<string, unknown>>(tabla: string, datos: Record<string, unknown>): Promise<Resultado<T>> {
  if (!TABLAS.has(tabla)) return { ok: false, error: 'Sección no válida' };
  const resultado = await llamar<T>('retuerto_admin_guardar', { p_tabla: tabla, p_datos: datos });
  if (resultado.ok && TABLAS_CON_AVISOS.has(tabla)) enviarDespues();
  return resultado;
}

export async function borrarRecurso(tabla: string, id: string): Promise<Resultado> {
  if (!TABLAS.has(tabla)) return { ok: false, error: 'Sección no válida' };
  return llamar('retuerto_admin_borrar', { p_tabla: tabla, p_id: id });
}

// RPC concretas del panel y del portal (nunca las de servicio).
const PERMITIDAS = new Set([
  'retuerto_ajustes_guardar', 'retuerto_usuarios_guardar', 'retuerto_cuotas_emitir', 'retuerto_asistencia_marcar',
  'retuerto_instalaciones_repetir', 'retuerto_fisio_agenda', 'retuerto_fisio_ficha', 'retuerto_admin_opciones',
  'retuerto_portal_huecos', 'retuerto_entrenador_huecos', 'retuerto_entrenador_reservar_cita', 'retuerto_entrenador_cancelar_cita', 'retuerto_portal_reservar_cita', 'retuerto_portal_cancelar_cita', 'retuerto_portal_comprar_loteria',
  'retuerto_portal_pedir_tienda', 'retuerto_portal_inscribir', 'retuerto_portal_cancelar_inscripcion', 'retuerto_portal_notificaciones_leidas',
  'retuerto_asistencia_resumen', 'retuerto_fisio_cerrar_cita', 'retuerto_fisio_repetir_cita', 'retuerto_entrenador_avisar_lesion',
]);

export async function accion<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<Resultado<T>> {
  if (!PERMITIDAS.has(fn)) return { ok: false, error: 'Acción no válida' };
  const resultado = await llamar<T>(fn, args);
  if (resultado.ok && ACCIONES_CON_AVISOS.test(fn)) enviarDespues();
  return resultado;
}

/** Huecos del fisio de varios días en una sola llamada: { '2027-01-02': [...] }. Mismos permisos que la RPC de un día. */
export async function huecosPortal<T = { staff_id: string; fisio: string; inicio: string; fin: string }>(dias: string[], tipo: string, jugador: string): Promise<Resultado<Record<string, T[]>>> {
  if (!Array.isArray(dias) || dias.length > 42 || !dias.every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))) return { ok: false, error: 'Fechas no válidas' };
  const data: Record<string, T[]> = {};
  // De ocho en ocho, para no abrir una conexión por cada día del mes a la vez.
  for (let i = 0; i < dias.length; i += 8) {
    const tanda = await Promise.all(dias.slice(i, i + 8).map(async d => [d, await llamar<T[]>('retuerto_portal_huecos', { p_fecha: d, p_tipo_id: tipo, p_jugador_id: jugador })] as const));
    for (const [d, r] of tanda) {
      if (!r.ok) return { ok: false, error: r.error };
      data[d] = r.data ?? [];
    }
  }
  return { ok: true, data };
}

// Acceso -----------------------------------------------------------------------
const destinoSeguro = (next: unknown) => typeof next === 'string' && /^\/(gestion|mi-club)(\/[\w/-]*)?$/.test(next) ? next : '';

/** Backend local: entra con un perfil de prueba. */
export async function entrarLocal(form: FormData) {
  if (!PGLITE_ACTIVO) return;
  const perfil = PERFILES_LOCALES.find(p => p.clave === form.get('perfil'));
  if (!perfil) return;
  (await cookies()).set(COOKIE_PERFIL, perfil.clave, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 12 });
  redirect(destinoSeguro(form.get('next')) || (perfil.clave === 'familia' ? '/mi-club' : '/gestion'));
}

/** Envía el enlace de acceso por email (Supabase Auth, sin contraseñas). */
export async function enviarEnlace(_: unknown, form: FormData): Promise<{ ok: boolean; mensaje: string }> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, mensaje: 'Escribe un email válido.' };
  const supabase = await supabaseUsuario();
  if (!supabase) return { ok: false, mensaje: 'El acceso todavía no está configurado. Habla con el club.' };
  const sitio = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'http://localhost:3000';
  const next = destinoSeguro(form.get('next'));
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${sitio}/auth/confirmar${next ? `?next=${encodeURIComponent(next)}` : ''}`, shouldCreateUser: true },
  });
  if (error) return { ok: false, mensaje: error.status === 429 ? 'Has pedido varios enlaces seguidos. Espera un minuto.' : 'No hemos podido enviar el enlace. Inténtalo de nuevo.' };
  // Mismo mensaje exista o no la ficha: no se revela quién está dado de alta.
  return { ok: true, mensaje: `Te hemos enviado un enlace a ${email}. Ábrelo en este dispositivo para entrar.` };
}

/** Entra con email y contraseña (cuentas que ya tienen contraseña en Supabase, p. ej. personal del club). */
export async function entrarConContrasena(_: unknown, form: FormData): Promise<{ ok: boolean; mensaje: string }> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || !password) return { ok: false, mensaje: 'Escribe tu email y tu contraseña.' };
  const supabase = await supabaseUsuario();
  if (!supabase) return { ok: false, mensaje: 'El acceso todavía no está configurado. Habla con el club.' };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // Mismo mensaje exista o no la cuenta: no se revela quién está dado de alta.
  if (error) return { ok: false, mensaje: error.status === 429 ? 'Demasiados intentos seguidos. Espera un minuto.' : 'Email o contraseña incorrectos.' };
  redirect(destinoSeguro(form.get('next')) || '/gestion');
}

export async function cambiarContrasena(_: unknown, form: FormData): Promise<{ ok: boolean; mensaje: string }> {
  if (PGLITE_ACTIVO) return { ok: false, mensaje: 'En el backend local no hay contraseñas.' };
  const actual = String(form.get('actual') ?? '');
  const nueva = String(form.get('nueva') ?? '');
  const repetir = String(form.get('repetir') ?? '');
  if (!actual || !nueva) return { ok: false, mensaje: 'Rellena la contraseña actual y la nueva.' };
  if (nueva.length < 8) return { ok: false, mensaje: 'La nueva contraseña debe tener al menos 8 caracteres.' };
  if (nueva !== repetir) return { ok: false, mensaje: 'Las dos contraseñas nuevas no coinciden.' };
  if (nueva === actual) return { ok: false, mensaje: 'La nueva contraseña tiene que ser distinta de la actual.' };
  const supabase = await supabaseUsuario();
  if (!supabase) return { ok: false, mensaje: 'El acceso todavía no está configurado.' };
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) return { ok: false, mensaje: 'Tu sesión ha caducado. Vuelve a entrar.' };
  // Se comprueba la contraseña actual antes de cambiarla (una sesión abierta no basta).
  const { error: errorActual } = await supabase.auth.signInWithPassword({ email, password: actual });
  if (errorActual) return { ok: false, mensaje: errorActual.status === 429 ? 'Demasiados intentos seguidos. Espera un minuto.' : 'La contraseña actual no es correcta.' };
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) return { ok: false, mensaje: error.code === 'weak_password' ? 'Esa contraseña es demasiado débil. Prueba con una más larga.' : 'No se ha podido cambiar la contraseña. Inténtalo de nuevo.' };
  return { ok: true, mensaje: 'Contraseña cambiada. La próxima vez entra con la nueva.' };
}

export async function salir(form?: FormData) {
  // Este dispositivo deja de recibir avisos privados (citas, pagos); los de partidos siguen.
  const avisos = form?.get('avisos');
  if (endpointValido(avisos)) await rpcServicio('retuerto_servicio_push_desvincular', { p_endpoint: avisos });
  if (PGLITE_ACTIVO) (await cookies()).delete(COOKIE_PERFIL);
  else await (await supabaseUsuario())?.auth.signOut();
  redirect('/acceso');
}
