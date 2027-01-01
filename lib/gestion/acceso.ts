// Reglas del acceso sin dependencias de servidor, para poder probarlas.

export const MIN_CONTRASENA = 8;

/** Solo se redirige dentro del panel, del portal o a la página de contraseña (sin redirecciones abiertas). */
export const destinoSeguro = (next: unknown): string =>
  typeof next === 'string' && /^\/(?:(?:gestion|mi-club)(?:\/[\w/-]*)?|acceso\/contrasena)$/.test(next) ? next : '';

const VENTANA_ENLACE = 30 * 60;
const METODOS_ENLACE = new Set(['otp', 'magiclink', 'recovery', 'email/signup', 'invite']);

/**
 * ¿Ha entrado hace poco con un enlace de su correo? Solo entonces puede poner contraseña sin
 * escribir la actual: una sesión abierta en un ordenador ajeno no basta. `amr` viene del JWT ya verificado.
 */
export function entroConEnlace(amr: unknown, ahora = Date.now()): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some(a => a && typeof a === 'object' && METODOS_ENLACE.has(a.method)
    && typeof a.timestamp === 'number' && ahora / 1000 - a.timestamp < VENTANA_ENLACE);
}

/** Error de la contraseña nueva, o null si vale. */
export function errorContrasenaNueva(nueva: string, repetir: string): string | null {
  if (nueva.length < MIN_CONTRASENA) return `La nueva contraseña debe tener al menos ${MIN_CONTRASENA} caracteres.`;
  if (nueva !== repetir) return 'Las dos contraseñas nuevas no coinciden.';
  return null;
}
