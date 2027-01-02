// Cómo se enseña cada formulario: icono, color y en qué bloques van los campos.
import {
  Banknote, Box, Building2, CalendarClock, CalendarDays, ClipboardList, Dumbbell, FileText, HandCoins, HandHeart, Handshake, HeartPulse, House, KeyRound, Landmark, Megaphone, Newspaper, PackageOpen,
  PiggyBank, Receipt, Shirt, ShoppingBag, Ticket, TicketCheck, User, UserPlus, Users, type LucideIcon,
} from 'lucide-react';

export interface Presentacion {
  Icono: LucideIcon;
  color: string;
  nota?: string;
  /** Título de cada bloque y sus campos. Los que no salgan aquí van en «Más opciones». */
  bloques: readonly (readonly [string, readonly string[]])[];
  /** Texto del botón al crear. */
  boton?: string;
}

const GRANATE = '#b4102f', AZUL = '#1763c6', VERDE = '#157a43', MORADO = '#7c3aed', NARANJA = '#c05a00', TURQUESA = '#0e7f8c', GRIS = '#475569';

export const PRESENTACION: Record<string, Presentacion> = {
  loteria_sorteos: { Icono: Ticket, color: GRANATE, nota: 'El número, lo que cuesta y cuántas unidades hay para repartir.', bloques: [
    ['El número', ['nombre', 'numero', 'fecha_sorteo']], ['Precio y unidades', ['formato', 'precio_centimos', 'juega_centimos', 'unidades_total']],
    ['Venta a las familias', ['venta_online', 'max_por_compra', 'activo']]] },
  loteria_asignaciones: { Icono: TicketCheck, color: GRANATE, nota: 'Papeletas que se lleva alguien para venderlas.', bloques: [
    ['Quién se lo lleva', ['responsable', 'jugador_id', 'familia_id']], ['Papeletas', ['sorteo_id', 'unidades', 'entregado']], ['Lo que ha devuelto', ['devueltas', 'cobrado_centimos', 'liquidado']]] },
  loteria_pedidos: { Icono: Ticket, color: GRANATE, nota: 'Una venta hecha en el club.', bloques: [['Comprador', ['nombre', 'telefono', 'familia_id']], ['Qué compra', ['sorteo_id', 'unidades', 'estado']]] },
  avisos: { Icono: Megaphone, color: GRANATE, boton: 'Publicar', nota: 'Las familias lo ven al momento en «Mi club».', bloques: [['El anuncio', ['titulo', 'cuerpo']], ['Fotos o cartel', ['imagenes']], ['Para quién', ['destino', 'equipo_id']], ['Cómo sale', ['fijado', 'publicado', 'caduca']]] },
  noticias: { Icono: Newspaper, color: GRANATE, nota: 'Sale en la web pública: la ve cualquiera.', bloques: [['La noticia', ['titulo', 'resumen', 'cuerpo']], ['Fotos', ['fotos', 'fotos_autorizadas', 'pie_foto', 'foto_web']],
    ['Cuándo y dónde sale', ['fecha', 'portada_hasta', 'destacada', 'publicada']], ['Detalles', ['categoria', 'firma', 'equipo_ids']]] },
  eventos: { Icono: CalendarDays, color: NARANJA, nota: 'Campus, torneos, viajes o cenas. Las familias se apuntan desde «Mi club».', bloques: [
    ['Qué es', ['titulo', 'tipo', 'descripcion']], ['Cuándo y dónde', ['inicio', 'fin', 'lugar']], ['Plazas y precio', ['precio_centimos', 'plazas', 'equipo_ids']],
    ['Inscripción', ['publicado', 'inscripcion_abierta', 'cierre_inscripcion']]] },
  inscripciones: { Icono: UserPlus, color: NARANJA, nota: 'Apunta a un jugador a un evento.', bloques: [['Quién y a qué', ['evento_id', 'jugador_id', 'familia_id']], ['Plaza', ['estado', 'observaciones']]] },
  tienda_productos: { Icono: ShoppingBag, color: MORADO, nota: 'Sale en la tienda de «Mi club» si está a la venta.', bloques: [['El producto', ['nombre', 'precio_centimos', 'categoria', 'descripcion']], ['Tallas y existencias', ['tallas', 'stock', 'personalizable']], ['Venta', ['activo', 'orden']]] },
  tienda_pedidos: { Icono: ShoppingBag, color: MORADO, bloques: [['El pedido', ['familia_id', 'jugador_id', 'total_centimos', 'created_at']], ['Cómo va', ['estado', 'notas']]] },
  patrocinadores: { Icono: Handshake, color: VERDE, nota: 'El acuerdo con la empresa y lo que se le da a cambio.', bloques: [
    ['La empresa', ['nombre', 'contacto', 'telefono', 'email']], ['El acuerdo', ['estado', 'importe_centimos', 'inicio', 'fin', 'contraprestaciones']]] },
  familias: { Icono: House, color: AZUL, nota: 'Agrupa a sus jugadores y a sus tutores.', bloques: [['La familia', ['nombre', 'telefono', 'direccion']], ['Socios', ['socio', 'numero_socio']]] },
  familia_tutores: { Icono: KeyRound, color: AZUL, nota: 'Entrará en «Mi club» con este correo.', bloques: [['Tutor o tutora', ['familia_id', 'nombre', 'email', 'telefono']]] },
  socio_solicitudes: { Icono: UserPlus, color: AZUL, bloques: [['La solicitud', ['familia_id', 'nombre', 'email', 'telefono', 'mensaje', 'created_at']], ['Respuesta', ['estado']]] },
  mandatos_sepa: { Icono: Landmark, color: GRIS, bloques: [['La cuenta', ['familia_id', 'titular', 'iban']], ['El mandato', ['referencia', 'firmado', 'activo']]] },
  documentos: { Icono: FileText, color: TURQUESA, nota: 'Licencias, reconocimientos médicos y autorizaciones.', bloques: [['De quién y qué es', ['jugador_id', 'tipo']], ['Cómo está', ['estado', 'caduca', 'notas']]] },
  jugadores: { Icono: User, color: AZUL, bloques: [['El jugador', ['nombre', 'apellidos', 'fecha_nacimiento', 'dorsal']], ['Equipo y familia', ['equipo_id', 'familia_id']], ['Estado', ['estado_medico', 'autoriza_imagen', 'activo']]] },
  equipos: { Icono: Shirt, color: AZUL, bloques: [['El equipo', ['nombre', 'categoria', 'temporada', 'slug']]] },
  equipo_staff: { Icono: Users, color: AZUL, bloques: [['Quién y dónde', ['staff_id', 'equipo_id', 'funcion']]] },
  espacios: { Icono: Building2, color: VERDE, nota: 'Un campo, una sala o un vestuario que se reserva por horas.', bloques: [['El espacio', ['nombre', 'tipo', 'divisible']]] },
  material: { Icono: Box, color: NARANJA, nota: 'Avisa cuando queda menos del mínimo.', bloques: [['Qué es', ['nombre', 'categoria', 'ubicacion']], ['Cuánto hay', ['cantidad', 'minimo', 'estado']]] },
  material_prestamos: { Icono: PackageOpen, color: NARANJA, nota: 'Quién se lleva qué y hasta cuándo.', bloques: [['Qué se lleva', ['material_id', 'cantidad']], ['Quién', ['responsable', 'equipo_id']], ['Fechas', ['salida', 'devolucion_prevista', 'devuelto']]] },
  voluntarios: { Icono: HandHeart, color: GRANATE, bloques: [['La persona', ['nombre', 'telefono', 'email', 'familia_id']], ['En qué ayuda', ['puestos', 'certificado_caduca', 'activo']]] },
  turnos: { Icono: CalendarClock, color: GRANATE, nota: 'Puedes dejarlo sin persona y cubrirlo después.', bloques: [['El turno', ['titulo', 'puesto']], ['Cuándo', ['inicio', 'fin']], ['Quién lo cubre', ['voluntario_id']]] },
  movimientos: { Icono: Receipt, color: VERDE, bloques: [['El apunte', ['tipo', 'concepto', 'importe_centimos', 'fecha']], ['Dónde se apunta', ['categoria_id', 'cuenta_id']], ['Justificante', ['tercero', 'documento', 'conciliado']]] },
  cuentas: { Icono: Landmark, color: AZUL, bloques: [['La cuenta', ['nombre', 'tipo', 'saldo_inicial_centimos', 'activa']]] },
  categorias_contables: { Icono: ClipboardList, color: GRIS, bloques: [['La categoría', ['nombre', 'tipo', 'activa']]] },
  presupuestos: { Icono: PiggyBank, color: VERDE, bloques: [['La partida', ['categoria_id', 'temporada', 'importe_centimos']]] },
  cuotas_conceptos: { Icono: HandCoins, color: AZUL, bloques: [['La cuota', ['nombre', 'importe_centimos', 'vence', 'temporada']], ['A quién se cobra', ['aplica', 'equipo_ids', 'activo']]] },
  cargos: { Icono: Banknote, color: AZUL, bloques: [['A quién', ['familia_id', 'jugador_id']], ['Qué debe', ['concepto', 'origen', 'importe_centimos', 'vence']], ['Pago', ['estado', 'metodo', 'pagado_at']]] },
  fisio_tipos: { Icono: HeartPulse, color: TURQUESA, bloques: [['La cita', ['nombre', 'minutos', 'precio_centimos', 'color']], ['Reserva', ['reservable_online', 'activo']]] },
  fisio_horario: { Icono: CalendarClock, color: TURQUESA, bloques: [['La franja', ['staff_id', 'dia_semana', 'desde', 'hasta']]] },
  fisio_bloqueos: { Icono: CalendarClock, color: TURQUESA, bloques: [['El bloqueo', ['staff_id', 'inicio', 'fin', 'motivo', 'equipo_id']]] },
  lesiones: { Icono: HeartPulse, color: TURQUESA, bloques: [['La lesión', ['jugador_id', 'descripcion', 'zona']], ['Cómo va', ['estado', 'inicio', 'alta_prevista', 'alta']]] },
};
export const presentacionDe = (tabla: string): Presentacion => PRESENTACION[tabla] ?? { Icono: Dumbbell, color: GRIS, bloques: [] };
