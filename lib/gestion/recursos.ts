// Definición de las tablas que se gestionan con el editor genérico del panel
// (lista + buscador + formulario). Compartido con el navegador: solo describe
// la interfaz; qué puede leer o escribir cada rol lo decide Postgres.
import type { Rol } from './roles';
import { CATEGORIAS_TIENDA } from './tienda';

export type TipoCampo = 'texto' | 'textarea' | 'email' | 'tel' | 'numero' | 'dinero' | 'fecha' | 'fechahora' | 'hora'
  | 'si_no' | 'opcion' | 'ref' | 'refs' | 'etiquetas' | 'color' | 'roles' | 'fotos';

/** Tablas de las que se piden opciones (retuerto_admin_opciones). */
export type TablaOpciones = 'equipos' | 'familias' | 'jugadores' | 'staff' | 'fisios' | 'espacios' | 'cuentas' | 'categorias_contables'
  | 'fisio_tipos' | 'loteria_sorteos' | 'voluntarios' | 'material' | 'eventos' | 'tienda_productos';

export interface Campo {
  clave: string;
  etiqueta: string;
  tipo: TipoCampo;
  requerido?: boolean;
  opciones?: readonly (readonly [string, string])[];
  ref?: TablaOpciones;
  ayuda?: string;
  defecto?: unknown;
  /** Ocupa todo el ancho del formulario. */
  ancho?: boolean;
  /** No se edita (lo calcula la base de datos). */
  soloLectura?: boolean;
  /** Solo se pide al crear. */
  soloAlCrear?: boolean;
  /** Fecha de caducidad: en la lista se marca si ya pasó o pasa en 30 días. */
  vence?: boolean;
  /** Solo se pide si otro campo tiene ese valor; si no, se guarda vacío. */
  si?: { campo: string; valor: string | boolean };
  /** Etiquetas que se ofrecen para pulsar en vez de escribir. */
  sugerencias?: readonly string[];
  /** Solo cifras, y cuántas. */
  cifras?: number;
  ejemplo?: string;
  /** Textos largos con botones de formato (subtítulo, negrita, lista…). */
  formato?: boolean;
  /** Máximo de letras. */
  max?: number;
}

export interface Recurso {
  tabla: string;
  singular: string;
  plural: string;
  descripcion?: string;
  campos: Campo[];
  /** Columnas de la tabla (claves de campos). La primera es el título de la fila. */
  columnas: string[];
  /** Campos en los que busca el buscador. */
  buscar: string[];
  /** Roles que ven los botones de crear/editar/borrar (además de admin). */
  escribir: readonly Rol[];
  estricta?: boolean;
  /** Campo con un estado que se pinta como etiqueta de color. */
  estado?: { campo: string; tonos: Record<string, 'ok' | 'aviso' | 'error' | 'neutro' | 'info'> };
  sinBorrar?: boolean;
  /** Qué más se pierde al borrar: se avisa antes de confirmar. */
  alBorrar?: string;
  sinCrear?: boolean;
  /** Campo (opción o referencia) por el que se puede filtrar la lista con un desplegable. */
  filtro?: string;
  /** La primera columna une estos campos (p. ej. nombre y apellidos) y lleva un avatar con las iniciales. */
  persona?: string[];
}

const s = (...pares: [string, string][]) => pares;

export const ESTADOS_MEDICOS = s(['apto', 'Apto'], ['recuperacion', 'En recuperación'], ['lesionado', 'Lesionado']);

export const RECURSOS = {
  equipos: {
    tabla: 'equipos', alBorrar: 'Sus jugadores se quedan sin equipo y se pierden sus entrenamientos, la asistencia y el cuerpo técnico asignado. Si solo deja de competir, edítalo y quita «Activo».', singular: 'equipo', plural: 'Equipos', escribir: ['presidencia', 'coordinacion', 'secretaria'],
    descripcion: 'Equipos de la temporada. El identificador enlaza con la web pública (datos de la federación).',
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'categoria', etiqueta: 'Categoría', tipo: 'opcion', requerido: true, opciones: s(['senior', 'Sénior'], ['juvenil', 'Juvenil'], ['cadete', 'Cadete'], ['infantil', 'Infantil'], ['alevin', 'Alevín'], ['benjamin', 'Benjamín'], ['prebenjamin', 'Prebenjamín'], ['femenino', 'Femenino'], ['otro', 'Otro']) },
      { clave: 'slug', etiqueta: 'Identificador web', tipo: 'texto', requerido: true, ayuda: 'Igual que en la web pública, p. ej. alevin-2015-a' },
      { clave: 'temporada', etiqueta: 'Temporada', tipo: 'texto', requerido: true, defecto: '2026-2027' },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
    ],
    columnas: ['nombre', 'categoria', 'temporada', 'activo'], buscar: ['nombre', 'categoria'],
  },
  equipo_staff: {
    tabla: 'equipo_staff', singular: 'miembro del cuerpo técnico', plural: 'Cuerpo técnico', escribir: ['presidencia', 'coordinacion'],
    campos: [
      { clave: 'equipo_id', etiqueta: 'Equipo', tipo: 'ref', ref: 'equipos', requerido: true },
      { clave: 'staff_id', etiqueta: 'Persona', tipo: 'ref', ref: 'staff', requerido: true },
      { clave: 'funcion', etiqueta: 'Función', tipo: 'opcion', opciones: s(['entrenador', 'Entrenador/a'], ['segundo', 'Segundo/a'], ['delegado', 'Delegado/a'], ['preparador', 'Preparador/a físico']), defecto: 'entrenador' },
    ],
    columnas: ['staff_id', 'equipo_id', 'funcion'], buscar: [],
  },
  jugadores: {
    tabla: 'jugadores', alBorrar: 'Se pierden también sus documentos, su asistencia, sus inscripciones y su historial de fisioterapia. Si solo deja el club, edítalo y quita «Activo».', singular: 'jugador', plural: 'Jugadores', escribir: ['presidencia', 'secretaria', 'coordinacion'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'apellidos', defecto: '', etiqueta: 'Apellidos', tipo: 'texto' },
      { clave: 'equipo_id', etiqueta: 'Equipo', tipo: 'ref', ref: 'equipos' },
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias' },
      { clave: 'fecha_nacimiento', etiqueta: 'Fecha de nacimiento', tipo: 'fecha' },
      { clave: 'dorsal', etiqueta: 'Dorsal', tipo: 'numero' },
      { clave: 'estado_medico', etiqueta: 'Estado médico', tipo: 'opcion', opciones: ESTADOS_MEDICOS, soloLectura: true, ayuda: 'Lo actualiza fisioterapia con las lesiones.' },
      { clave: 'autoriza_imagen', etiqueta: 'Autoriza uso de imagen', tipo: 'si_no', defecto: false },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'equipo_id', 'dorsal', 'fecha_nacimiento', 'estado_medico', 'activo'], buscar: ['nombre', 'apellidos'], filtro: 'equipo_id',
    persona: ['nombre', 'apellidos'],
    estado: { campo: 'estado_medico', tonos: { apto: 'ok', recuperacion: 'aviso', lesionado: 'error' } },
  },
  familias: {
    tabla: 'familias', alBorrar: 'Se pierden también sus tutores con acceso a «Mi club» y su domiciliación; sus jugadores se quedan sin familia. Si solo deja el club, edítala y quita «Activa».', singular: 'familia', plural: 'Familias y socios', escribir: ['presidencia', 'secretaria', 'tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ayuda: 'P. ej. Familia García López' },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
      { clave: 'direccion', etiqueta: 'Dirección', tipo: 'texto', ancho: true },
      { clave: 'socio', etiqueta: 'Socio/a del club', tipo: 'si_no', defecto: false },
      { clave: 'numero_socio', etiqueta: 'Nº de socio', tipo: 'numero', si: { campo: 'socio', valor: true } },
      { clave: 'activa', etiqueta: 'Activa', tipo: 'si_no', defecto: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'telefono', 'socio', 'numero_socio', 'activa'], buscar: ['nombre', 'telefono'],
  },
  socio_solicitudes: {
    tabla: 'socio_solicitudes', singular: 'solicitud', plural: 'Solicitudes de socio', escribir: ['presidencia', 'secretaria', 'tesoreria'], sinCrear: true,
    descripcion: 'Las familias las envían desde «Mi club». Al marcar una como aceptada, la familia pasa a socia y recibe el siguiente número libre.',
    campos: [
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias', soloLectura: true },
      { clave: 'nombre', etiqueta: 'Quién la pide', tipo: 'texto', soloLectura: true },
      { clave: 'email', etiqueta: 'Email', tipo: 'email', soloLectura: true },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel', soloLectura: true },
      { clave: 'mensaje', etiqueta: 'Mensaje', tipo: 'textarea', ancho: true, soloLectura: true },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', requerido: true, opciones: s(['pendiente', 'Pendiente'], ['aceptada', 'Aceptada'], ['rechazada', 'Rechazada']) },
      { clave: 'created_at', etiqueta: 'Recibida', tipo: 'fechahora', soloLectura: true },
    ],
    columnas: ['nombre', 'familia_id', 'estado', 'created_at'], buscar: ['nombre', 'email'],
    estado: { campo: 'estado', tonos: { pendiente: 'aviso', aceptada: 'ok', rechazada: 'neutro' } },
  },
  familia_tutores: {
    tabla: 'familia_tutores', singular: 'tutor', plural: 'Tutores con acceso al portal', escribir: ['presidencia', 'secretaria'],
    descripcion: 'Cada tutor entra en «Mi club» con este email (recibe un enlace de acceso). Se vincula solo la primera vez.',
    campos: [
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias', requerido: true },
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'email', etiqueta: 'Email', tipo: 'email', requerido: true },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
    ],
    columnas: ['nombre', 'email', 'familia_id', 'telefono'], buscar: ['nombre', 'email'],
  },
  mandatos_sepa: {
    tabla: 'mandatos_sepa', singular: 'mandato SEPA', plural: 'Domiciliaciones (SEPA)', escribir: ['tesoreria'],
    campos: [
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias', requerido: true },
      { clave: 'titular', etiqueta: 'Titular de la cuenta', tipo: 'texto', requerido: true },
      { clave: 'iban', etiqueta: 'IBAN', tipo: 'texto', requerido: true },
      { clave: 'referencia', etiqueta: 'Referencia del mandato', tipo: 'texto', requerido: true },
      { clave: 'firmado', etiqueta: 'Firmado el', tipo: 'fecha', requerido: true },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
    ],
    columnas: ['familia_id', 'titular', 'iban', 'firmado', 'activo'], buscar: ['titular', 'referencia'],
  },
  documentos: {
    tabla: 'documentos', singular: 'documento', plural: 'Documentación', escribir: ['presidencia', 'secretaria'],
    campos: [
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores', requerido: true },
      { clave: 'tipo', etiqueta: 'Documento', tipo: 'opcion', requerido: true, opciones: s(['licencia', 'Licencia federativa'], ['reconocimiento_medico', 'Reconocimiento médico'], ['autorizacion_imagen', 'Autorización de imagen'], ['rgpd', 'Protección de datos'], ['dni', 'DNI'], ['seguro', 'Seguro'], ['otro', 'Otro']) },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['pendiente', 'Pendiente'], ['entregado', 'Entregado'], ['validado', 'Validado'], ['rechazado', 'Rechazado']), defecto: 'pendiente' },
      { clave: 'caduca', etiqueta: 'Caduca', tipo: 'fecha', vence: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['jugador_id', 'tipo', 'estado', 'caduca'], buscar: [], filtro: 'tipo',
    estado: { campo: 'estado', tonos: { pendiente: 'aviso', entregado: 'info', validado: 'ok', rechazado: 'error' } },
  },
  avisos: {
    tabla: 'avisos', singular: 'anuncio', plural: 'Avisos', escribir: ['presidencia', 'comunicacion', 'secretaria', 'coordinacion', 'entrenador'],
    descripcion: 'Las familias los ven en «Mi club». Los avisos de equipo solo los ven las familias de ese equipo; los de staff, solo el panel.',
    campos: [
      { clave: 'titulo', etiqueta: 'Título', tipo: 'texto', requerido: true, ancho: true, ejemplo: 'Cambio de horario del viernes' },
      { clave: 'cuerpo', defecto: '', etiqueta: 'Texto', tipo: 'textarea', ancho: true },
      { clave: 'imagenes', etiqueta: 'Fotos', tipo: 'fotos', ancho: true, defecto: [], ayuda: 'Si salen jugadores, solo los que tengan la autorización de imagen.' },
      { clave: 'destino', etiqueta: 'Para', tipo: 'opcion', opciones: s(['familias', 'Todas las familias'], ['equipo', 'Un equipo'], ['staff', 'Solo staff (panel)']), defecto: 'familias' },
      { clave: 'equipo_id', etiqueta: 'Equipo', tipo: 'ref', ref: 'equipos', requerido: true, si: { campo: 'destino', valor: 'equipo' } },
      { clave: 'fijado', etiqueta: 'Fijado arriba', tipo: 'si_no', defecto: false },
      { clave: 'publicado', etiqueta: 'Publicado', tipo: 'si_no', defecto: true },
      { clave: 'caduca', etiqueta: 'Visible hasta', tipo: 'fecha' },
    ],
    columnas: ['titulo', 'destino', 'equipo_id', 'fijado', 'publicado', 'caduca'], buscar: ['titulo', 'cuerpo'],
  },
  noticias: {
    tabla: 'noticias', singular: 'noticia', plural: 'Noticias', escribir: ['presidencia'],
    descripcion: 'Salen en la portada y en la página Noticias de la web. Las ve cualquiera.',
    alBorrar: 'La noticia y sus fotos desaparecen de la web y los enlaces compartidos dejan de funcionar. Si solo quieres esconderla, apaga «Publicada».',
    campos: [
      { clave: 'titulo', etiqueta: 'Título', tipo: 'texto', requerido: true, ancho: true, max: 160, ejemplo: 'El juvenil A gana el derbi' },
      { clave: 'resumen', etiqueta: 'Resumen', tipo: 'textarea', ancho: true, max: 400, defecto: '', ayuda: 'Una o dos frases. Sale debajo del título en la portada.' },
      { clave: 'cuerpo', etiqueta: 'Texto', tipo: 'textarea', ancho: true, max: 30000, defecto: '', formato: true },
      { clave: 'fotos', etiqueta: 'Fotos', tipo: 'fotos', ancho: true, defecto: [], ayuda: 'La primera es la portada. Las demás salen al final de la noticia.' },
      { clave: 'fotos_autorizadas', etiqueta: 'Quienes salen en las fotos tienen la autorización de imagen', tipo: 'si_no', defecto: false, ayuda: 'Hay que confirmarlo para publicar con fotos: las ve cualquiera.' },
      { clave: 'pie_foto', etiqueta: 'Pie de foto', tipo: 'texto', ancho: true, max: 300, defecto: '', ejemplo: 'Celebración del gol en Ibarreta' },
      { clave: 'foto_web', etiqueta: 'Si no subes ninguna, usar esta del club', tipo: 'opcion', opciones: s(['/fotos/celebracion.webp', 'Celebración'], ['/fotos/jugadores.webp', 'Jugadores'], ['/fotos/duelo.webp', 'Duelo'], ['/fotos/regate.webp', 'Regate'], ['/fotos/carrera.webp', 'Carrera'], ['/fotos/capitan.webp', 'Capitán'], ['/fotos/dorsal-17.webp', 'Dorsal 17']) },
      { clave: 'categoria', etiqueta: 'Categoría', tipo: 'texto', requerido: true, max: 40, defecto: 'Club', ejemplo: 'Club, Cantera, Primer equipo…' },
      { clave: 'firma', etiqueta: 'Firma', tipo: 'texto', requerido: true, max: 80, defecto: 'Redacción SD Retuerto Sport' },
      { clave: 'equipo_ids', etiqueta: 'Equipos de los que habla', tipo: 'refs', ref: 'equipos', defecto: [] },
      { clave: 'fecha', etiqueta: 'Fecha', tipo: 'fecha', requerido: true, ayuda: 'Si pones un día que no ha llegado, sale ese día.' },
      { clave: 'portada_hasta', etiqueta: 'En la portada hasta', tipo: 'fecha', ayuda: 'Después sigue en la página Noticias. Vacío: hasta que haya otras más nuevas.' },
      { clave: 'destacada', etiqueta: 'Destacada', tipo: 'si_no', defecto: false, ayuda: 'Sale la primera y en la tarjeta grande de la portada.' },
      { clave: 'publicada', etiqueta: 'Publicada', tipo: 'si_no', defecto: true, ayuda: 'Apagada se guarda como borrador y no se ve en la web.' },
    ],
    columnas: ['titulo', 'categoria', 'fecha', 'destacada', 'publicada'], buscar: ['titulo', 'resumen', 'cuerpo'],
  },
  espacios: {
    tabla: 'espacios', singular: 'espacio', plural: 'Espacios', escribir: ['presidencia', 'coordinacion'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'tipo', etiqueta: 'Tipo', tipo: 'opcion', opciones: s(['campo', 'Campo'], ['vestuario', 'Vestuario'], ['sala', 'Sala'], ['gimnasio', 'Gimnasio'], ['otro', 'Otro']), defecto: 'campo' },
      { clave: 'divisible', etiqueta: 'Se reserva por mitades', tipo: 'si_no', defecto: false },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
    ],
    columnas: ['nombre', 'tipo', 'divisible', 'activo'], buscar: ['nombre'],
  },
  material: {
    tabla: 'material', singular: 'material', plural: 'Inventario', escribir: ['coordinacion'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'categoria', etiqueta: 'Categoría', tipo: 'opcion', opciones: s(['entrenamiento', 'Entrenamiento'], ['partido', 'Partido'], ['botiquin', 'Botiquín'], ['equipacion', 'Equipación'], ['instalacion', 'Instalación'], ['otro', 'Otro']), defecto: 'entrenamiento' },
      { clave: 'cantidad', etiqueta: 'Cantidad', tipo: 'numero', defecto: 0 },
      { clave: 'minimo', etiqueta: 'Mínimo (avisa si hay menos)', tipo: 'numero', defecto: 0 },
      { clave: 'ubicacion', etiqueta: 'Ubicación', tipo: 'texto' },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['bueno', 'Bueno'], ['regular', 'Regular'], ['reponer', 'Reponer']), defecto: 'bueno' },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'categoria', 'cantidad', 'minimo', 'ubicacion', 'estado'], buscar: ['nombre', 'ubicacion'],
    estado: { campo: 'estado', tonos: { bueno: 'ok', regular: 'aviso', reponer: 'error' } },
  },
  material_prestamos: {
    tabla: 'material_prestamos', singular: 'préstamo', plural: 'Préstamos de material', escribir: ['coordinacion'],
    campos: [
      { clave: 'material_id', etiqueta: 'Material', tipo: 'ref', ref: 'material', requerido: true },
      { clave: 'cantidad', etiqueta: 'Cantidad', tipo: 'numero', defecto: 1 },
      { clave: 'responsable', etiqueta: 'Quién lo tiene', tipo: 'texto', requerido: true },
      { clave: 'equipo_id', etiqueta: 'Equipo', tipo: 'ref', ref: 'equipos' },
      { clave: 'salida', etiqueta: 'Salida', tipo: 'fecha', requerido: true },
      { clave: 'devolucion_prevista', etiqueta: 'Devolución prevista', tipo: 'fecha' },
      { clave: 'devuelto', etiqueta: 'Devuelto el', tipo: 'fecha' },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['material_id', 'cantidad', 'responsable', 'salida', 'devolucion_prevista', 'devuelto'], buscar: ['responsable'],
  },
  patrocinadores: {
    tabla: 'patrocinadores', singular: 'patrocinador', plural: 'Patrocinio', escribir: ['presidencia', 'tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Empresa', tipo: 'texto', requerido: true },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['negociando', 'Negociando'], ['activo', 'Activo'], ['vencido', 'Vencido'], ['baja', 'Baja']), defecto: 'negociando' },
      { clave: 'importe_centimos', etiqueta: 'Importe (€)', tipo: 'dinero', defecto: 0 },
      { clave: 'inicio', etiqueta: 'Desde', tipo: 'fecha' },
      { clave: 'fin', etiqueta: 'Hasta', tipo: 'fecha', vence: true },
      { clave: 'contacto', etiqueta: 'Persona de contacto', tipo: 'texto' },
      { clave: 'email', etiqueta: 'Email', tipo: 'email' },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
      { clave: 'contraprestaciones', etiqueta: 'Contraprestaciones', tipo: 'textarea', ancho: true, ayuda: 'Logo, vallas, redes…' },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'estado', 'importe_centimos', 'inicio', 'fin'], buscar: ['nombre', 'contacto'],
    estado: { campo: 'estado', tonos: { negociando: 'info', activo: 'ok', vencido: 'aviso', baja: 'neutro' } },
  },
  voluntarios: {
    tabla: 'voluntarios', singular: 'voluntario', plural: 'Voluntariado', escribir: ['presidencia', 'secretaria', 'eventos'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
      { clave: 'email', etiqueta: 'Email', tipo: 'email' },
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias' },
      { clave: 'puestos', etiqueta: 'Puestos', tipo: 'etiquetas', ancho: true, sugerencias: ['cantina', 'mesa', 'taquilla', 'arbitro', 'montaje'] },
      { clave: 'certificado_caduca', etiqueta: 'Certificado de delitos sexuales: caduca', tipo: 'fecha', vence: true, ayuda: 'Obligatorio para quien trata con menores.' },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'telefono', 'puestos', 'certificado_caduca', 'activo'], buscar: ['nombre', 'telefono'],
  },
  turnos: {
    tabla: 'turnos', singular: 'turno', plural: 'Turnos', escribir: ['presidencia', 'secretaria', 'eventos'],
    campos: [
      { clave: 'titulo', etiqueta: 'Turno', tipo: 'texto', requerido: true },
      { clave: 'puesto', etiqueta: 'Puesto', tipo: 'opcion', opciones: s(['cantina', 'Cantina'], ['mesa', 'Mesa'], ['taquilla', 'Taquilla'], ['arbitro', 'Árbitro'], ['montaje', 'Montaje'], ['otro', 'Otro']), defecto: 'otro' },
      { clave: 'inicio', etiqueta: 'Inicio', tipo: 'fechahora', requerido: true },
      { clave: 'fin', etiqueta: 'Fin', tipo: 'fechahora', requerido: true },
      { clave: 'voluntario_id', etiqueta: 'Voluntario', tipo: 'ref', ref: 'voluntarios' },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['titulo', 'puesto', 'inicio', 'fin', 'voluntario_id'], buscar: ['titulo'],
  },
  eventos: {
    tabla: 'eventos', singular: 'evento', plural: 'Eventos y campus', escribir: ['presidencia', 'eventos', 'coordinacion'],
    campos: [
      { clave: 'titulo', etiqueta: 'Título', tipo: 'texto', requerido: true, ancho: true },
      { clave: 'tipo', etiqueta: 'Tipo', tipo: 'opcion', opciones: s(['campus', 'Campus'], ['torneo', 'Torneo'], ['viaje', 'Viaje'], ['social', 'Social'], ['formacion', 'Formación'], ['otro', 'Otro']), defecto: 'otro' },
      { clave: 'lugar', etiqueta: 'Lugar', tipo: 'texto' },
      { clave: 'inicio', etiqueta: 'Empieza', tipo: 'fechahora', requerido: true },
      { clave: 'fin', etiqueta: 'Termina', tipo: 'fechahora' },
      { clave: 'precio_centimos', etiqueta: 'Precio por jugador (€)', tipo: 'dinero', defecto: 0 },
      { clave: 'plazas', etiqueta: 'Plazas', tipo: 'numero', ayuda: 'Vacío = sin límite. Si se llenan, lista de espera.' },
      { clave: 'inscripcion_abierta', etiqueta: 'Inscripción abierta en «Mi club»', tipo: 'si_no', defecto: false },
      { clave: 'cierre_inscripcion', etiqueta: 'Cierre de inscripción', tipo: 'fecha', ayuda: 'Vacío = hasta que empiece.' },
      { clave: 'equipo_ids', etiqueta: 'Solo para estos equipos', tipo: 'refs', ref: 'equipos', ayuda: 'Vacío = todos.', ancho: true },
      { clave: 'publicado', etiqueta: 'Visible para las familias', tipo: 'si_no', defecto: true },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea', ancho: true },
    ],
    columnas: ['titulo', 'tipo', 'inicio', 'precio_centimos', 'plazas', 'inscripcion_abierta'], buscar: ['titulo', 'lugar'],
  },
  inscripciones: {
    tabla: 'inscripciones', singular: 'inscripción', plural: 'Inscripciones', escribir: ['presidencia', 'eventos', 'coordinacion'],
    campos: [
      { clave: 'evento_id', etiqueta: 'Evento', tipo: 'ref', ref: 'eventos', requerido: true },
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores', requerido: true },
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias' },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['pendiente_pago', 'Pendiente de pago'], ['confirmada', 'Confirmada'], ['lista_espera', 'Lista de espera'], ['cancelada', 'Cancelada']), defecto: 'confirmada' },
      { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'textarea', ancho: true, ayuda: 'Alergias, talla…' },
    ],
    columnas: ['jugador_id', 'evento_id', 'estado', 'observaciones'], buscar: [],
    estado: { campo: 'estado', tonos: { pendiente_pago: 'aviso', confirmada: 'ok', lista_espera: 'info', cancelada: 'neutro' } },
  },
  fisio_tipos: {
    tabla: 'fisio_tipos', singular: 'tipo de cita', plural: 'Tipos de cita', escribir: ['fisio'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'minutos', etiqueta: 'Duración (min)', tipo: 'numero', requerido: true, defecto: 30 },
      { clave: 'color', etiqueta: 'Color en la agenda', tipo: 'color', defecto: '#7a1f3d' },
      { clave: 'precio_centimos', etiqueta: 'Precio (€)', tipo: 'dinero', ayuda: 'Vacío = gratis. Si tiene precio, se cobra a la familia.' },
      { clave: 'reservable_online', etiqueta: 'Las familias la piden desde «Mi club»', tipo: 'si_no', defecto: true },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
    ],
    columnas: ['nombre', 'minutos', 'precio_centimos', 'reservable_online', 'activo'], buscar: ['nombre'],
  },
  fisio_horario: {
    tabla: 'fisio_horario', singular: 'franja', plural: 'Horario semanal', escribir: ['fisio'],
    descripcion: 'Las familias solo pueden pedir cita dentro de estas franjas. Tú puedes poner citas a cualquier hora desde la agenda.',
    campos: [
      { clave: 'staff_id', etiqueta: 'Fisio', tipo: 'ref', ref: 'fisios', requerido: true },
      { clave: 'dia_semana', etiqueta: 'Día', tipo: 'opcion', requerido: true, opciones: s(['1', 'Lunes'], ['2', 'Martes'], ['3', 'Miércoles'], ['4', 'Jueves'], ['5', 'Viernes'], ['6', 'Sábado'], ['7', 'Domingo']) },
      { clave: 'desde', etiqueta: 'Desde', tipo: 'hora', requerido: true },
      { clave: 'hasta', etiqueta: 'Hasta', tipo: 'hora', requerido: true },
    ],
    columnas: ['staff_id', 'dia_semana', 'desde', 'hasta'], buscar: [],
  },
  fisio_bloqueos: {
    tabla: 'fisio_bloqueos', singular: 'bloqueo', plural: 'Bloqueos y huecos reservados', escribir: ['fisio'],
    descripcion: 'Sin equipo: nadie puede pedir cita (vacaciones, partido…). Con equipo: el hueco solo lo ven las familias de ese equipo.',
    campos: [
      { clave: 'staff_id', etiqueta: 'Fisio', tipo: 'ref', ref: 'fisios', requerido: true },
      { clave: 'inicio', etiqueta: 'Desde', tipo: 'fechahora', requerido: true },
      { clave: 'fin', etiqueta: 'Hasta', tipo: 'fechahora', requerido: true },
      { clave: 'motivo', etiqueta: 'Motivo', tipo: 'texto' },
      { clave: 'equipo_id', etiqueta: 'Reservado para el equipo', tipo: 'ref', ref: 'equipos' },
    ],
    columnas: ['staff_id', 'inicio', 'fin', 'motivo', 'equipo_id'], buscar: ['motivo'],
  },
  lesiones: {
    tabla: 'lesiones', singular: 'lesión', plural: 'Lesiones', escribir: ['fisio'], estricta: true,
    campos: [
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores', requerido: true },
      { clave: 'descripcion', etiqueta: 'Lesión', tipo: 'texto', requerido: true, ancho: true },
      { clave: 'zona', etiqueta: 'Zona', tipo: 'texto' },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['valorar', 'Por valorar'], ['activa', 'No entrena'], ['recuperacion', 'Entrena aparte'], ['grupo', 'Con el grupo, con límites'], ['alta', 'Alta']), defecto: 'activa' },
      { clave: 'inicio', etiqueta: 'Desde', tipo: 'fecha', requerido: true },
      { clave: 'alta_prevista', etiqueta: 'Alta prevista', tipo: 'fecha' },
      { clave: 'alta', etiqueta: 'Alta el', tipo: 'fecha' },
    ],
    columnas: ['jugador_id', 'descripcion', 'zona', 'estado', 'inicio', 'alta_prevista'], buscar: ['descripcion', 'zona'],
    estado: { campo: 'estado', tonos: { valorar: 'error', activa: 'error', recuperacion: 'aviso', grupo: 'info', alta: 'ok' } },
  },
  cuentas: {
    tabla: 'cuentas', singular: 'cuenta', plural: 'Cuentas', escribir: ['tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'tipo', etiqueta: 'Tipo', tipo: 'opcion', opciones: s(['caja', 'Caja (efectivo)'], ['banco', 'Banco'], ['pasarela', 'Pagos online'], ['otro', 'Otro']), defecto: 'banco' },
      { clave: 'saldo_inicial_centimos', etiqueta: 'Saldo inicial (€)', tipo: 'dinero', defecto: 0 },
      { clave: 'activa', etiqueta: 'Activa', tipo: 'si_no', defecto: true },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
    ],
    columnas: ['nombre', 'tipo', 'saldo_inicial_centimos', 'activa'], buscar: ['nombre'],
  },
  categorias_contables: {
    tabla: 'categorias_contables', singular: 'categoría', plural: 'Categorías contables', escribir: ['tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'tipo', etiqueta: 'Tipo', tipo: 'opcion', requerido: true, opciones: s(['ingreso', 'Ingreso'], ['gasto', 'Gasto']) },
      { clave: 'activa', etiqueta: 'Activa', tipo: 'si_no', defecto: true },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
    ],
    columnas: ['nombre', 'tipo', 'activa'], buscar: ['nombre'],
  },
  presupuestos: {
    tabla: 'presupuestos', singular: 'partida', plural: 'Presupuesto', escribir: ['presidencia', 'tesoreria'],
    campos: [
      { clave: 'temporada', etiqueta: 'Temporada', tipo: 'texto', requerido: true, defecto: '2026-2027' },
      { clave: 'categoria_id', etiqueta: 'Categoría', tipo: 'ref', ref: 'categorias_contables', requerido: true },
      { clave: 'importe_centimos', etiqueta: 'Importe previsto (€)', tipo: 'dinero', requerido: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['categoria_id', 'temporada', 'importe_centimos'], buscar: [],
  },
  movimientos: {
    tabla: 'movimientos', singular: 'apunte', plural: 'Movimientos', escribir: ['presidencia', 'tesoreria'],
    descripcion: 'Los cobros de cuotas, lotería, tienda y eventos se apuntan solos al marcarlos como pagados.',
    campos: [
      { clave: 'fecha', etiqueta: 'Fecha', tipo: 'fecha', requerido: true },
      { clave: 'tipo', etiqueta: 'Tipo', tipo: 'opcion', requerido: true, opciones: s(['gasto', 'Gasto'], ['ingreso', 'Ingreso']), defecto: 'gasto' },
      { clave: 'concepto', etiqueta: 'Concepto', tipo: 'texto', requerido: true, ancho: true },
      { clave: 'importe_centimos', etiqueta: 'Importe (€)', tipo: 'dinero', requerido: true },
      { clave: 'categoria_id', etiqueta: 'Categoría', tipo: 'ref', ref: 'categorias_contables' },
      { clave: 'cuenta_id', etiqueta: 'Cuenta', tipo: 'ref', ref: 'cuentas' },
      { clave: 'tercero', etiqueta: 'Proveedor / pagador', tipo: 'texto' },
      { clave: 'documento', etiqueta: 'Nº de factura', tipo: 'texto' },
      { clave: 'conciliado', etiqueta: 'Conciliado con el banco', tipo: 'si_no', defecto: false },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['fecha', 'concepto', 'tipo', 'importe_centimos', 'categoria_id', 'cuenta_id', 'conciliado'], buscar: ['concepto', 'tercero', 'documento'],
  },
  cuotas_conceptos: {
    tabla: 'cuotas_conceptos', singular: 'cuota', plural: 'Cuotas', escribir: ['tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: true },
      { clave: 'temporada', etiqueta: 'Temporada', tipo: 'texto', requerido: true, defecto: '2026-2027' },
      { clave: 'importe_centimos', etiqueta: 'Importe (€)', tipo: 'dinero', requerido: true },
      { clave: 'aplica', etiqueta: 'Se cobra a', tipo: 'opcion', opciones: s(['jugador', 'Cada jugador'], ['familia_socia', 'Cada familia socia']), defecto: 'jugador' },
      { clave: 'vence', etiqueta: 'Vence', tipo: 'fecha' },
      { clave: 'equipo_ids', etiqueta: 'Solo estos equipos', tipo: 'refs', ref: 'equipos', ayuda: 'Vacío = todos.', ancho: true },
      { clave: 'activo', etiqueta: 'Activa', tipo: 'si_no', defecto: true },
    ],
    columnas: ['nombre', 'temporada', 'importe_centimos', 'aplica', 'vence', 'activo'], buscar: ['nombre'],
  },
  cargos: {
    tabla: 'cargos', singular: 'cargo', plural: 'Cargos', escribir: ['tesoreria'],
    campos: [
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias', requerido: true },
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores' },
      { clave: 'concepto', etiqueta: 'Concepto', tipo: 'texto', requerido: true, ancho: true },
      { clave: 'origen', etiqueta: 'Origen', tipo: 'opcion', opciones: s(['cuota', 'Cuota'], ['loteria', 'Lotería'], ['tienda', 'Tienda'], ['evento', 'Evento'], ['fisio', 'Fisio'], ['otro', 'Otro']), defecto: 'otro', soloAlCrear: true },
      { clave: 'importe_centimos', etiqueta: 'Importe (€)', tipo: 'dinero', requerido: true },
      { clave: 'vence', etiqueta: 'Vence', tipo: 'fecha' },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['pendiente', 'Pendiente'], ['pagado', 'Pagado'], ['anulado', 'Anulado']), defecto: 'pendiente', soloLectura: true },
      { clave: 'metodo', etiqueta: 'Forma de pago', tipo: 'opcion', opciones: s(['online', 'Online'], ['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['remesa', 'Remesa'], ['bizum', 'Bizum'], ['tarjeta', 'Tarjeta']), soloLectura: true },
      { clave: 'pagado_at', etiqueta: 'Pagado el', tipo: 'fechahora', soloLectura: true },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['concepto', 'familia_id', 'importe_centimos', 'vence', 'estado', 'metodo'], buscar: ['concepto'],
    estado: { campo: 'estado', tonos: { pendiente: 'aviso', pagado: 'ok', anulado: 'neutro' } },
  },
  loteria_sorteos: {
    tabla: 'loteria_sorteos', singular: 'sorteo', plural: 'Sorteos', escribir: ['presidencia', 'loteria', 'tesoreria'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: true, ejemplo: 'Lotería de Navidad 2027' },
      { clave: 'fecha_sorteo', etiqueta: 'Fecha del sorteo', tipo: 'fecha', requerido: true },
      { clave: 'numero', etiqueta: 'Número', tipo: 'texto', requerido: true, cifras: 5, ejemplo: '00000' },
      { clave: 'formato', etiqueta: 'Se vende en', tipo: 'opcion', opciones: s(['participacion', 'Participaciones'], ['decimo', 'Décimos']), defecto: 'participacion' },
      { clave: 'precio_centimos', etiqueta: 'Precio de venta (€)', tipo: 'dinero', requerido: true },
      { clave: 'juega_centimos', etiqueta: 'Juega (€)', tipo: 'dinero', requerido: true, ayuda: 'Lo que juega cada unidad. La diferencia es el beneficio del club.' },
      { clave: 'unidades_total', etiqueta: 'Unidades disponibles', tipo: 'numero', requerido: true },
      { clave: 'venta_online', etiqueta: 'Venta en «Mi club»', tipo: 'si_no', defecto: false },
      { clave: 'max_por_compra', etiqueta: 'Máximo por compra online', tipo: 'numero', defecto: 10, si: { campo: 'venta_online', valor: true } },
      { clave: 'activo', etiqueta: 'Activo', tipo: 'si_no', defecto: true },
      { clave: 'premio_centimos', etiqueta: 'Premio por unidad (€)', tipo: 'dinero', ayuda: 'Tras el sorteo.' },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'numero', 'fecha_sorteo', 'precio_centimos', 'unidades_total', 'venta_online'], buscar: ['nombre', 'numero'],
  },
  loteria_asignaciones: {
    tabla: 'loteria_asignaciones', singular: 'talonario', plural: 'Talonarios entregados', escribir: ['loteria', 'tesoreria'],
    campos: [
      { clave: 'sorteo_id', etiqueta: 'Sorteo', tipo: 'ref', ref: 'loteria_sorteos', requerido: true },
      { clave: 'responsable', etiqueta: 'Responsable', tipo: 'texto', requerido: true },
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores' },
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias' },
      { clave: 'unidades', etiqueta: 'Unidades entregadas', tipo: 'numero', requerido: true },
      { clave: 'devueltas', etiqueta: 'Devueltas sin vender', tipo: 'numero', defecto: 0 },
      { clave: 'cobrado_centimos', etiqueta: 'Dinero entregado (€)', tipo: 'dinero', defecto: 0 },
      { clave: 'entregado', etiqueta: 'Entregado el', tipo: 'fecha', requerido: true },
      { clave: 'liquidado', etiqueta: 'Liquidado', tipo: 'si_no', defecto: false },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
    ],
    columnas: ['responsable', 'sorteo_id', 'unidades', 'devueltas', 'cobrado_centimos', 'liquidado'], buscar: ['responsable'],
  },
  loteria_pedidos: {
    tabla: 'loteria_pedidos', singular: 'venta', plural: 'Ventas y pedidos', escribir: ['loteria', 'tesoreria'],
    campos: [
      { clave: 'sorteo_id', etiqueta: 'Sorteo', tipo: 'ref', ref: 'loteria_sorteos', requerido: true },
      { clave: 'nombre', etiqueta: 'Comprador', tipo: 'texto', requerido: true },
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias' },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
      { clave: 'unidades', etiqueta: 'Unidades', tipo: 'numero', requerido: true },
      { clave: 'importe_centimos', etiqueta: 'Importe', tipo: 'dinero', soloLectura: true, ayuda: 'Se calcula solo.' },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['reservado', 'Reservado (sin pagar)'], ['pagado', 'Pagado'], ['entregado', 'Entregado'], ['cancelado', 'Cancelado']), defecto: 'pagado' },
      { clave: 'canal', etiqueta: 'Canal', tipo: 'opcion', opciones: s(['club', 'En el club'], ['online', 'Online']), defecto: 'club', soloLectura: true },
    ],
    columnas: ['nombre', 'sorteo_id', 'unidades', 'importe_centimos', 'estado', 'canal'], buscar: ['nombre'],
    estado: { campo: 'estado', tonos: { reservado: 'aviso', pagado: 'ok', entregado: 'info', cancelado: 'neutro' } },
  },
  tienda_productos: {
    tabla: 'tienda_productos', singular: 'producto', plural: 'Productos', escribir: ['presidencia', 'tienda'],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
      { clave: 'categoria', etiqueta: 'Categoría', tipo: 'opcion', requerido: true, ancho: true, opciones: CATEGORIAS_TIENDA.map(([c, t]) => [c, t] as const) },
      { clave: 'precio_centimos', etiqueta: 'Precio (€)', tipo: 'dinero', requerido: true },
      { clave: 'tallas', etiqueta: 'Tallas', tipo: 'etiquetas', ancho: true, sugerencias: ['6', '8', '10', '12', '14', '16', 'XS', 'S', 'M', 'L', 'XL', 'XXL'], ayuda: 'Sin tallas = talla única.' },
      { clave: 'stock', etiqueta: 'Stock', tipo: 'numero', ayuda: 'Vacío = bajo pedido.' },
      { clave: 'personalizable', etiqueta: 'Admite nombre/dorsal', tipo: 'si_no', defecto: false },
      { clave: 'activo', etiqueta: 'A la venta', tipo: 'si_no', defecto: true },
      { clave: 'orden', etiqueta: 'Orden', tipo: 'numero', defecto: 0 },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea', ancho: true },
    ],
    columnas: ['nombre', 'categoria', 'precio_centimos', 'tallas', 'stock', 'activo'], buscar: ['nombre'],
  },
  tienda_pedidos: {
    tabla: 'tienda_pedidos', singular: 'pedido', plural: 'Pedidos', escribir: ['tienda'], sinCrear: true,
    campos: [
      { clave: 'familia_id', etiqueta: 'Familia', tipo: 'ref', ref: 'familias', soloLectura: true },
      { clave: 'jugador_id', etiqueta: 'Jugador', tipo: 'ref', ref: 'jugadores', soloLectura: true },
      { clave: 'total_centimos', etiqueta: 'Total', tipo: 'dinero', soloLectura: true },
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opcion', opciones: s(['pendiente_pago', 'Pendiente de pago'], ['pagado', 'Pagado: preparar'], ['preparado', 'Preparado'], ['entregado', 'Entregado'], ['cancelado', 'Cancelado']) },
      { clave: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: true },
      { clave: 'created_at', etiqueta: 'Fecha', tipo: 'fechahora', soloLectura: true },
    ],
    columnas: ['familia_id', 'jugador_id', 'total_centimos', 'estado', 'created_at'], buscar: [],
    estado: { campo: 'estado', tonos: { pendiente_pago: 'aviso', pagado: 'info', preparado: 'info', entregado: 'ok', cancelado: 'neutro' } },
  },
} satisfies Record<string, Recurso>;

export type ClaveRecurso = keyof typeof RECURSOS;
export const recurso = (clave: ClaveRecurso): Recurso => RECURSOS[clave];

/** Tablas de opciones que necesita un recurso. */
export const refsDe = (r: Recurso) => [...new Set(r.campos.filter(c => c.ref).map(c => c.ref!))];
