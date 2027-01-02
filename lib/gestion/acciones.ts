'use server';

import { cookies } from 'next/headers';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { enviarDespues } from '../avisos/enviar';
import { endpointValido } from '../avisos/tipos';
import { destinoSeguro, entroConEnlace, errorContrasenaNueva } from './acceso';
import { COOKIE_PERFIL, PERFILES_LOCALES, PGLITE_ACTIVO } from './dev-pglite';
import { ETIQUETA_NOTICIAS } from '../noticias';
import { MAX_BYTES_FOTO, type TablaFotos } from './imagen';
import { RECURSOS } from './recursos';
import { mensajeError, rpc, rpcServicio } from './rpc';
import { supabaseCorreo, supabaseUsuario } from './supabase';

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
  if (resultado.ok && tabla === 'noticias') updateTag(ETIQUETA_NOTICIAS); // La web pública se rehace al momento.
  return resultado;
}

export async function borrarRecurso(tabla: string, id: string): Promise<Resultado> {
  if (!TABLAS.has(tabla)) return { ok: false, error: 'Sección no válida' };
  const resultado = await llamar('retuerto_admin_borrar', { p_tabla: tabla, p_id: id });
  if (resultado.ok && tabla === 'noticias') updateTag(ETIQUETA_NOTICIAS);
  return resultado;
}

/** Sube una foto (JPEG ya reducido por el navegador) y devuelve su id. Queda suelta hasta que se guarda el anuncio o la noticia. */
export async function subirFoto(tabla: TablaFotos, form: FormData): Promise<Resultado<string>> {
  const foto = form.get('foto');
  if (!(foto instanceof Blob) || !foto.size || foto.size > MAX_BYTES_FOTO) return { ok: false, error: 'La foto no es válida o pesa demasiado.' };
  return llamar<string>(tabla === 'noticias' ? 'retuerto_noticias_foto_subir' : 'retuerto_avisos_imagen_subir', { p_datos: Buffer.from(await foto.arrayBuffer()).toString('base64') });
}

// RPC concretas del panel y del portal (nunca las de servicio).
const PERMITIDAS = new Set([
  'retuerto_ajustes_guardar', 'retuerto_usuarios_guardar', 'retuerto_cuotas_emitir', 'retuerto_asistencia_marcar',
  'retuerto_instalaciones_repetir', 'retuerto_fisio_agenda', 'retuerto_fisio_ficha', 'retuerto_admin_opciones',
  'retuerto_portal_huecos', 'retuerto_entrenador_huecos', 'retuerto_entrenador_reservar_cita', 'retuerto_entrenador_cancelar_cita', 'retuerto_portal_reservar_cita', 'retuerto_portal_cancelar_cita', 'retuerto_portal_comprar_loteria',
  'retuerto_portal_pedir_tienda', 'retuerto_portal_inscribir', 'retuerto_portal_cancelar_inscripcion', 'retuerto_portal_notificaciones_leidas',
  'retuerto_asistencia_resumen', 'retuerto_fisio_cerrar_cita', 'retuerto_fisio_repetir_cita', 'retuerto_entrenador_avisar_lesion', 'retuerto_asistente_quitar',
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
interface Respuesta { ok: boolean; mensaje: string }

/** Backend local: entra con un perfil de prueba. */
export async function entrarLocal(form: FormData) {
  if (!PGLITE_ACTIVO) return;
  const perfil = PERFILES_LOCALES.find(p => p.clave === form.get('perfil'));
  if (!perfil) return;
  (await cookies()).set(COOKIE_PERFIL, perfil.clave, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 12 });
  redirect(destinoSeguro(form.get('next')) || (perfil.clave === 'familia' ? '/mi-club' : '/gestion'));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIN_CUPO = 'Ahora mismo no podemos enviar más correos. Prueba dentro de una hora o llama al club.';

/**
 * Envía un enlace de acceso; al abrirlo se entra y se pone la contraseña.
 * 'alta' = tiene ficha pero nunca ha entrado: aún no hay cuenta que recuperar, así que se crea.
 */
async function enviarCorreoAcceso(email: string, tipo: 'entrar' | 'recuperar'): Promise<string | null> {
  if (PGLITE_ACTIVO) return null; // En local nunca se envían correos de verdad.
  const supabase = supabaseCorreo();
  if (!supabase) return 'El acceso todavía no está configurado. Habla con el club.';
  const vuelta = `${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'http://localhost:3000'}/acceso/bienvenida`;
  const { error } = tipo === 'recuperar'
    ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: vuelta })
    : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: vuelta, shouldCreateUser: true } });
  if (!error) return null;
  console.error('[acceso] correo no enviado:', error.code ?? error.status);
  return error.status === 429 ? SIN_CUPO : 'No hemos podido enviar el correo. Inténtalo de nuevo.';
}

const fichaDe = (email: string) => rpcServicio<'cuenta' | 'alta'>('retuerto_servicio_acceso_email', { p_email: email });

/** Primera vez: enlace para crear la contraseña, solo si el club tiene ese email. */
export async function enviarEnlace(_: unknown, form: FormData): Promise<Respuesta> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, mensaje: 'Escribe un email válido.' };
  const { data: ficha, error } = await fichaDe(email);
  const fallo = error || ficha ? await enviarCorreoAcceso(email, 'entrar') : null;
  // Mismo mensaje exista o no la ficha: no se revela quién está dado de alta.
  return fallo ? { ok: false, mensaje: fallo } : { ok: true, mensaje: email };
}

/** He olvidado la contraseña: enlace para poner una nueva (la antigua no se puede leer ni enviar). */
export async function recuperarContrasena(_: unknown, form: FormData): Promise<Respuesta> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, mensaje: 'Escribe un email válido.' };
  const { data: ficha } = await fichaDe(email);
  const fallo = await enviarCorreoAcceso(email, ficha === 'alta' ? 'entrar' : 'recuperar');
  return fallo ? { ok: false, mensaje: fallo } : { ok: true, mensaje: email };
}

/** Llegada desde el enlace del correo: cambia los tokens por la cookie de sesión. */
export async function abrirEnlace(access: string, refresh: string): Promise<{ ok: boolean }> {
  if (typeof access !== 'string' || typeof refresh !== 'string' || !access || !refresh) return { ok: false };
  const supabase = await supabaseUsuario();
  if (!supabase) return { ok: false };
  const { error } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
  return { ok: !error };
}

const TIPOS_SOLICITUD = new Set(['familia', 'jugador', 'socio', 'personal']);

/** Solicitud de acceso de quien no está dado de alta. La resuelve la junta o secretaría en /gestion/accesos. */
export async function solicitarAcceso(form: FormData): Promise<Respuesta> {
  const v = (n: string, max: number) => String(form.get(n) ?? '').trim().slice(0, max);
  const datos = { nombre: v('nombre', 120), email: v('email', 200).toLowerCase(), telefono: v('telefono', 30), tipo: v('tipo', 20), detalle: v('detalle', 300) };
  // Campo trampa: las personas no lo ven; si viene relleno es un robot.
  if (form.get('web')) return { ok: true, mensaje: datos.email };
  if (datos.nombre.length < 2) return { ok: false, mensaje: 'Escribe tu nombre y apellidos.' };
  if (!EMAIL.test(datos.email)) return { ok: false, mensaje: 'Escribe un email válido.' };
  if (!TIPOS_SOLICITUD.has(datos.tipo)) return { ok: false, mensaje: 'Elige quién eres.' };
  const { data, error } = await rpcServicio<string>('retuerto_servicio_acceso_solicitar', { p_datos: datos });
  if (error) {
    console.error('[acceso] solicitud no guardada:', error.code);
    return { ok: false, mensaje: error.code === '22023' ? error.message : 'No hemos podido guardar la solicitud. Inténtalo de nuevo o llama al club.' };
  }
  // Ya tenía ficha: no hace falta que nadie la apruebe. La respuesta es la misma.
  if (data === 'registrado') await enviarCorreoAcceso(datos.email, 'entrar');
  return { ok: true, mensaje: datos.email };
}

/** Panel: acepta (crea la ficha y avisa por correo) o rechaza una solicitud de acceso. */
export async function resolverAcceso(id: string, aceptar: boolean, datos: { familia_id?: string; familia_nombre?: string; rol?: string } = {}): Promise<Resultado<{ correo: string | null }>> {
  const r = await llamar<{ email: string }>('retuerto_acceso_resolver', { p_id: id, p_aceptar: aceptar, p_datos: datos });
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, data: { correo: aceptar && r.data ? await enviarCorreoAcceso(r.data.email, 'entrar') : null } };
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
  redirect(destinoSeguro(form.get('next')) || '/acceso/entrar');
}

/** Cambia la contraseña. Pide la actual, salvo si acaba de entrar con un enlace de su correo. */
export async function cambiarContrasena(_: unknown, form: FormData): Promise<Respuesta> {
  if (PGLITE_ACTIVO) return { ok: false, mensaje: 'En el backend local no hay contraseñas.' };
  const actual = String(form.get('actual') ?? '');
  const nueva = String(form.get('nueva') ?? '');
  const fallo = errorContrasenaNueva(nueva, String(form.get('repetir') ?? ''));
  if (fallo) return { ok: false, mensaje: fallo };
  const supabase = await supabaseUsuario();
  if (!supabase) return { ok: false, mensaje: 'El acceso todavía no está configurado.' };
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) return { ok: false, mensaje: 'Tu sesión ha caducado. Vuelve a entrar.' };
  const { data: token } = await supabase.auth.getClaims();
  if (!entroConEnlace(token?.claims?.amr)) {
    // Se comprueba la contraseña actual antes de cambiarla (una sesión abierta no basta).
    if (!actual) return { ok: false, mensaje: 'Escribe tu contraseña actual. Si no la recuerdas, pide un enlace a tu correo.' };
    if (nueva === actual) return { ok: false, mensaje: 'La nueva contraseña tiene que ser distinta de la actual.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password: actual });
    if (error) return { ok: false, mensaje: error.status === 429 ? 'Demasiados intentos seguidos. Espera un minuto.' : 'La contraseña actual no es correcta.' };
  }
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) return { ok: false, mensaje: error.code === 'weak_password' ? 'Esa contraseña es demasiado débil. Prueba con una más larga.'
    : error.code === 'same_password' ? 'Esa ya es tu contraseña. Elige una distinta.' : 'No se ha podido cambiar la contraseña. Inténtalo de nuevo.' };
  // Quien tuviera la contraseña antigua se queda fuera: se cierran las demás sesiones.
  const { error: errorSesiones } = await supabase.auth.signOut({ scope: 'others' });
  return { ok: true, mensaje: `Contraseña guardada. La próxima vez entra con ella.${errorSesiones ? '' : ' Hemos cerrado la sesión en tus otros dispositivos.'}` };
}

export async function salir(form?: FormData) {
  // Este dispositivo deja de recibir avisos privados (citas, pagos); los de partidos siguen.
  const avisos = form?.get('avisos');
  if (endpointValido(avisos)) await rpcServicio('retuerto_servicio_push_desvincular', { p_endpoint: avisos });
  if (PGLITE_ACTIVO) (await cookies()).delete(COOKIE_PERFIL);
  else await (await supabaseUsuario())?.auth.signOut();
  redirect('/acceso');
}
