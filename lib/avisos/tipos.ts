// Avisos al móvil: tipos y utilidades puras, compartidas por el navegador, el servidor y los tests.

export type Ambito = 'mios' | 'elegidos' | 'todos';

export interface Preferencias {
  horarios: boolean;
  previa: boolean;
  resultados: boolean;
  ambito: Ambito;
  equipos: string[];
  citas: boolean;
  recordatorio: boolean;
  pagos: boolean;
  anuncios: boolean;
  fisio_citas: boolean;
  fisio_resumen: boolean;
}

export const PREFERENCIAS_INICIALES: Preferencias = {
  horarios: true, previa: true, resultados: true, ambito: 'mios', equipos: [],
  citas: true, recordatorio: true, pagos: true, anuncios: true, fisio_citas: true, fisio_resumen: true,
};

export interface Suscripcion { endpoint: string; p256dh: string; auth: string }

// Servicios de envío de los navegadores. El servidor hace peticiones a la dirección que manda el
// navegador: sin esta lista, cualquiera podría usarlo para llamar a otros sitios.
const SERVICIOS = [
  /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^jmt17\.google\.com$/, // Chrome, Edge en Android, Brave…
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, // Firefox
  /^([a-z0-9-]+\.)*push\.apple\.com$/, // Safari
  /^([a-z0-9-]+\.)*notify\.windows\.com$/, // Edge en Windows
];

export function endpointValido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && SERVICIOS.some(s => s.test(url.hostname));
  } catch {
    return false;
  }
}

export const suscripcionValida = (s: unknown): s is Suscripcion => {
  const v = s as Partial<Suscripcion> | null;
  return Boolean(v) && endpointValido(v!.endpoint)
    && typeof v!.p256dh === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(v!.p256dh)
    && typeof v!.auth === 'string' && /^[A-Za-z0-9_-]{16,40}$/.test(v!.auth);
};

/** Deja solo preferencias conocidas y con el tipo correcto. */
export function limpiarPreferencias(p: unknown): Partial<Preferencias> {
  const entrada = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const salida: Record<string, unknown> = {};
  for (const [clave, inicial] of Object.entries(PREFERENCIAS_INICIALES)) {
    const valor = entrada[clave];
    if (typeof inicial === 'boolean' && typeof valor === 'boolean') salida[clave] = valor;
  }
  if (['mios', 'elegidos', 'todos'].includes(entrada.ambito as string)) salida.ambito = entrada.ambito;
  if (Array.isArray(entrada.equipos)) salida.equipos = entrada.equipos.filter(e => typeof e === 'string' && /^[a-z0-9-]{1,60}$/.test(e)).slice(0, 60);
  return salida as Partial<Preferencias>;
}

export interface Aviso { tipo: string; titulo: string; cuerpo: string; url: string; etiqueta: string; caduca: string }

const GRUPOS: Record<string, { titulo: (n: number) => string; url: string }> = {
  resultados: { titulo: n => `${n} resultados del Retuerto`, url: '/partidos?estado=resultados' },
  horarios: { titulo: n => `Cambios en ${n} partidos`, url: '/partidos' },
  previa: { titulo: n => `Mañana juegan ${n} equipos`, url: '/partidos' },
};

/** Con tres o más avisos de partidos del mismo tipo, se juntan en uno. */
export function agrupar(avisos: Aviso[], ahora = Date.now()): Aviso[] {
  const salida = avisos.filter(a => !GRUPOS[a.tipo]);
  for (const [tipo, grupo] of Object.entries(GRUPOS)) {
    const suyos = avisos.filter(a => a.tipo === tipo);
    if (suyos.length < 3) { salida.push(...suyos); continue; }
    const lineas = suyos.slice(0, 5).map(a => tipo === 'resultados' ? a.cuerpo : a.titulo.replace(/^.*? · /, ''));
    if (suyos.length > 5) lineas.push(`y ${suyos.length - 5} más`);
    salida.push({
      tipo, titulo: grupo.titulo(suyos.length), cuerpo: tipo === 'resultados' ? lineas.join('\n') : lineas.join(', '), url: grupo.url,
      etiqueta: `${tipo}-${new Date(ahora).toISOString().slice(0, 13)}`,
      caduca: suyos.map(a => a.caduca).sort((a, b) => Date.parse(b) - Date.parse(a))[0]!,
    });
  }
  return salida;
}
