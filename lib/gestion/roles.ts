// Roles del panel y qué secciones ve cada uno. Compartido con el navegador.
// La seguridad real está en Postgres (RLS por retuerto.recursos y comprobaciones
// de rol en cada RPC); esto solo decide qué se enseña en la interfaz.

export const ROLES = {
  admin: 'Administración',
  presidencia: 'Presidencia / Junta',
  tesoreria: 'Tesorería',
  secretaria: 'Secretaría',
  coordinacion: 'Coordinación deportiva',
  entrenador: 'Entrenador/a',
  fisio: 'Fisioterapia',
  loteria: 'Lotería',
  tienda: 'Tienda',
  eventos: 'Eventos y campus',
  comunicacion: 'Comunicación',
} as const;

export type Rol = keyof typeof ROLES;
export const LISTA_ROLES = Object.keys(ROLES) as Rol[];

export type Grupo = 'inicio' | 'deportivo' | 'fisio' | 'economia' | 'club' | 'admin';
export const GRUPOS: Record<Grupo, string> = {
  inicio: '',
  deportivo: 'Deportivo',
  fisio: 'Fisioterapia',
  economia: 'Economía',
  club: 'Club',
  admin: 'Administración',
};

export type Icono = 'home' | 'users' | 'user' | 'shirt' | 'calendar' | 'clipboard' | 'stethoscope' | 'heart' | 'clock' | 'wallet'
  | 'receipt' | 'chart' | 'ticket' | 'bag' | 'party' | 'megaphone' | 'handshake' | 'hands' | 'box' | 'building' | 'file' | 'shield' | 'settings' | 'chat' | 'key' | 'news';

export interface Seccion {
  href: string;
  label: string;
  icono: Icono;
  grupo: Grupo;
  /** Roles que la ven (admin la ve siempre salvo `soloRoles`). */
  roles: readonly Rol[];
  /** true = admin NO la ve por defecto (datos de salud). */
  estricta?: boolean;
  /** Otra ruta que también la marca como activa en el menú. */
  incluye?: string;
}

export const SECCIONES: Seccion[] = [
  { href: '/gestion', label: 'Inicio', icono: 'home', grupo: 'inicio', roles: LISTA_ROLES.filter(r => r !== 'fisio') },

  { href: '/gestion/equipos', label: 'Equipos', icono: 'shirt', grupo: 'deportivo', roles: ['presidencia', 'secretaria', 'coordinacion', 'entrenador'] },
  { href: '/gestion/jugadores', label: 'Jugadores', icono: 'users', grupo: 'deportivo', roles: ['presidencia', 'secretaria', 'coordinacion', 'entrenador'] },
  { href: '/gestion/asistencia', label: 'Asistencia', icono: 'clipboard', grupo: 'deportivo', roles: ['coordinacion', 'entrenador'] },
  { href: '/gestion/instalaciones', label: 'Instalaciones', icono: 'building', grupo: 'deportivo', roles: ['presidencia', 'secretaria', 'coordinacion', 'entrenador', 'eventos'] },
  { href: '/gestion/material', label: 'Material', icono: 'box', grupo: 'deportivo', roles: ['coordinacion', 'entrenador'] },

  { href: '/gestion/fisio/hoy', label: 'Hoy', icono: 'clipboard', grupo: 'fisio', roles: ['fisio'], estricta: true },
  { href: '/gestion/fisio', label: 'Agenda', icono: 'calendar', grupo: 'fisio', roles: ['fisio', 'coordinacion'] },
  { href: '/gestion/fisio/lesiones', label: 'Lesiones y fichas', icono: 'stethoscope', grupo: 'fisio', roles: ['fisio'], estricta: true, incluye: '/gestion/fisio/jugador' },
  { href: '/gestion/fisio/disponibilidad', label: 'Horario y tipos', icono: 'clock', grupo: 'fisio', roles: ['fisio'] },
  { href: '/gestion/fisio/equipo', label: 'Fisio de mi equipo', icono: 'heart', grupo: 'fisio', roles: ['entrenador', 'coordinacion'] },

  { href: '/gestion/contabilidad', label: 'Contabilidad', icono: 'chart', grupo: 'economia', roles: ['presidencia', 'tesoreria'] },
  { href: '/gestion/cobros', label: 'Cobros y cuotas', icono: 'wallet', grupo: 'economia', roles: ['presidencia', 'tesoreria'] },
  { href: '/gestion/loteria', label: 'Lotería', icono: 'ticket', grupo: 'economia', roles: ['presidencia', 'tesoreria', 'loteria'] },
  { href: '/gestion/tienda', label: 'Tienda', icono: 'bag', grupo: 'economia', roles: ['presidencia', 'tesoreria', 'tienda'] },
  { href: '/gestion/patrocinio', label: 'Patrocinio', icono: 'handshake', grupo: 'economia', roles: ['presidencia', 'tesoreria'] },

  { href: '/gestion/familias', label: 'Familias y socios', icono: 'user', grupo: 'club', roles: ['presidencia', 'tesoreria', 'secretaria'] },
  { href: '/gestion/accesos', label: 'Solicitudes de acceso', icono: 'key', grupo: 'club', roles: ['presidencia', 'secretaria'] },
  { href: '/gestion/documentos', label: 'Documentación', icono: 'file', grupo: 'club', roles: ['presidencia', 'secretaria', 'coordinacion'] },
  { href: '/gestion/avisos', label: 'Tablón de anuncios', icono: 'megaphone', grupo: 'club', roles: ['comunicacion', 'secretaria', 'coordinacion', 'entrenador', 'presidencia'] },
  { href: '/gestion/noticias', label: 'Noticias de la web', icono: 'news', grupo: 'club', roles: ['presidencia'] },
  { href: '/gestion/eventos', label: 'Eventos y campus', icono: 'party', grupo: 'club', roles: ['presidencia', 'tesoreria', 'secretaria', 'coordinacion', 'eventos', 'comunicacion'] },
  { href: '/gestion/voluntarios', label: 'Voluntariado', icono: 'hands', grupo: 'club', roles: ['presidencia', 'secretaria', 'coordinacion', 'eventos'] },

  { href: '/gestion/usuarios', label: 'Usuarios y roles', icono: 'shield', grupo: 'admin', roles: [] },
  { href: '/gestion/preguntas', label: 'Preguntas del chat', icono: 'chat', grupo: 'admin', roles: [] },
  { href: '/gestion/auditoria', label: 'Registro de cambios', icono: 'clipboard', grupo: 'admin', roles: [] },
  { href: '/gestion/ajustes', label: 'Ajustes', icono: 'settings', grupo: 'admin', roles: [] },
];

export function tieneRol(roles: readonly string[], permitidos: readonly Rol[], estricta = false): boolean {
  if (!estricta && roles.includes('admin')) return true;
  return permitidos.some(r => roles.includes(r));
}

function seccionDe(href: string): Seccion | undefined {
  return [...SECCIONES].sort((a, b) => b.href.length - a.href.length).find(s => href === s.href || href.startsWith(`${s.href}/`));
}

export function puedeVer(roles: readonly string[], href: string): boolean {
  if (!roles.length) return false;
  const s = seccionDe(href);
  return s ? tieneRol(roles, s.roles, s.estricta) : roles.includes('admin');
}

export const seccionesVisibles = (roles: readonly string[]) => SECCIONES.filter(s => tieneRol(roles, s.roles, s.estricta));

/** Dónde empieza cada uno: el resumen del club o, si no lo ve (fisio), su primera sección. */
export const paginaInicial = (roles: readonly string[]) => seccionesVisibles(roles)[0]?.href ?? '/gestion/cuenta';
