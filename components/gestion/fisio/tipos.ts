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
