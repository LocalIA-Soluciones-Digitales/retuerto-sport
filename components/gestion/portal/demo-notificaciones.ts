import type { Notificacion } from './notificaciones';
import { diaMadrid, madridAIso, sumarDias } from '@/lib/gestion/formato';

export function demoNotificaciones(): Notificacion[] {
  const hoy = diaMadrid();
  const iso = (n: number, h: string) => madridAIso(sumarDias(hoy,n) + 'T' + h);
  return [
    { id: 'demo-notif-horario', titulo: 'Horario de partido confirmado', cuerpo: 'El próximo partido de Infantil A será a las 11:30 en Ibarreta.', enlace: '/mi-club-demo?jugador=demo-alex', leida: false, created_at: iso(0,'09:00') },
    { id: 'demo-notif', titulo: 'Cita de fisio confirmada', cuerpo: 'Alex tiene una cita de ejemplo esta semana.', enlace: '/mi-club-demo/fisio?vista=citas', leida: false, created_at: iso(-1,'17:00') },
    { id: 'demo-notif2', titulo: 'Nueva cuota disponible', cuerpo: 'Consulta los importes de demostración en Pagos.', enlace: '/mi-club-demo/pagos', leida: false, created_at: iso(-2,'09:00') },
    { id: 'demo-notif-doc', titulo: 'Autorización de imagen pendiente', cuerpo: 'Revisa la documentación de Dani.', enlace: '/mi-club-demo/jugadores#j-demo-dani', leida: true, created_at: iso(-3,'12:00') },
  ];
}
