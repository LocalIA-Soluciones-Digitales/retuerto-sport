import 'server-only';
import { cache } from 'react';
import { rpc } from '@/lib/gestion/rpc';

// Datos del portal de familias (todas las RPC filtran por la familia del usuario).

export interface Documento { tipo: string; estado: string; caduca: string | null }
export interface JugadorPortal {
  id: string; nombre: string; apellidos: string; dorsal: number | null; equipo: string | null; equipo_slug: string | null;
  estado_medico: 'apto' | 'recuperacion' | 'lesionado'; documentos: Documento[];
}
export interface InicioPortal {
  familia: { id: string; nombre: string; socio: boolean; numero_socio: number | null };
  jugadores: JugadorPortal[];
  pendiente_centimos: number;
  proximas_citas: { id: string; inicio: string; estado: string; jugador: string | null; tipo: string | null }[];
  avisos: { id: string; titulo: string; cuerpo: string; fijado: boolean; /** Ids de sus fotos. */ imagenes?: string[]; equipo: string | null; created_at: string }[];
  notificaciones: { id: string; titulo: string; cuerpo: string; enlace: string | null; leida: boolean; created_at: string }[];
}

/** Una sola llamada por petición: la comparten el layout y las páginas. */
export const portalInicio = cache(async () => (await rpc<InicioPortal>('retuerto_portal_inicio')).data);

export interface CargoPortal {
  id: string; concepto: string; origen: string; importe_centimos: number; vence: string | null;
  estado: 'pendiente' | 'pagado'; metodo: string | null; pagado_at: string | null; jugador: string | null;
}
export const portalPagos = cache(async () => (await rpc<{ cargos: CargoPortal[]; instrucciones: string }>('retuerto_portal_pagos')).data);

export const DOCUMENTOS: Record<string, string> = {
  licencia: 'Licencia federativa',
  reconocimiento_medico: 'Reconocimiento médico',
  autorizacion_imagen: 'Autorización de imagen',
  rgpd: 'Protección de datos',
  dni: 'DNI',
  seguro: 'Seguro',
  otro: 'Otro documento',
};
export const ESTADO_DOC: Record<string, string> = { pendiente: 'Pendiente de entregar', entregado: 'Entregado', validado: 'Correcto', rechazado: 'Hay que repetirlo' };
export const ESTADO_MEDICO: Record<string, string> = { apto: 'Apto', recuperacion: 'En recuperación', lesionado: 'Lesionado' };
