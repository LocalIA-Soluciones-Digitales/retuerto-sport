// Forma de los datos de retuerto_fisio_agenda.
export interface Fisio { id: string; nombre: string }
export interface TipoCita { id: string; nombre: string; minutos: number; color: string; precio_centimos: number | null; reservable_online: boolean }
export interface Horario { id: string; staff_id: string; dia_semana: number; desde: string; hasta: string }
export interface Bloqueo { id: string; staff_id: string; inicio: string; fin: string; motivo: string | null; equipo: string | null; equipo_id: string | null }
export type EstadoCita = 'pendiente' | 'confirmada' | 'realizada' | 'cancelada' | 'no_presentado';
export interface Cita {
  id: string; staff_id: string; inicio: string; fin: string; estado: EstadoCita; origen: 'portal' | 'panel' | 'entrenador';
  tipo_id: string | null; tipo: string | null; color: string; jugador_id: string | null; titulo: string | null;
  equipo: string | null; motivo: string | null; telefono: string | null; estado_medico: string | null;
}
export interface Agenda { clinico: boolean; fisios: Fisio[]; tipos: TipoCita[]; horario: Horario[]; bloqueos: Bloqueo[]; citas: Cita[] }

export const ESTADOS_CITA: Record<EstadoCita, string> = {
  pendiente: 'Pendiente de confirmar',
  confirmada: 'Confirmada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  no_presentado: 'No se presentó',
};

/** Fases de una lesión. El entrenador ve esta etiqueta, nunca la lesión. */
export type Fase = 'valorar' | 'activa' | 'recuperacion' | 'grupo' | 'alta';
export const FASES: Record<Fase, string> = {
  valorar: 'Por valorar',
  activa: 'No entrena',
  recuperacion: 'Entrena aparte',
  grupo: 'Con el grupo, con límites',
  alta: 'Alta',
};
export const TONO_FASE: Record<Fase, 'error' | 'aviso' | 'info' | 'ok'> = { valorar: 'error', activa: 'error', recuperacion: 'aviso', grupo: 'info', alta: 'ok' };

export interface Lesion {
  id: string; jugador_id: string; descripcion: string; zona: string | null; inicio: string; alta_prevista: string | null; alta: string | null;
  estado: Fase; indicaciones: string | null; pautas: string | null;
}
export interface Nota { id: string; texto: string; dolor: number | null; lesion_id: string | null; created_at: string }
export interface Ficha {
  jugador: { id: string; nombre: string; equipo: string | null; fecha_nacimiento: string | null; estado_medico: string };
  ficha: { id: string; importante: string | null } | null;
  contactos: { nombre: string; telefono: string }[];
  lesiones: Lesion[];
  notas: Nota[];
  citas: { id: string; inicio: string; estado: EstadoCita; tipo: string | null; motivo: string | null }[];
}

export interface CitaHoy {
  id: string; inicio: string; fin: string; estado: EstadoCita; motivo: string | null; jugador_id: string | null; titulo: string | null;
  equipo: string | null; tipo: string | null; telefono: string | null; importante: string | null;
  lesiones: { id: string; descripcion: string; zona: string | null; estado: Fase }[];
  ultima_nota: { texto: string; dolor: number | null; created_at: string } | null;
}
export interface Hoy {
  citas: CitaHoy[];
  sin_cerrar: CitaHoy[];
  por_valorar: { id: string; jugador_id: string; jugador: string; equipo: string | null; descripcion: string; created_at: string; avisa: string | null }[];
}
