import type { Metadata } from 'next';
import { CalendarioInstalaciones, type Reserva } from '@/components/gestion/calendario/instalaciones';
import { BotonAnadir } from '@/components/gestion/editor';
import { Cabecera, puedeEscribir, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { aIso } from '@/lib/gestion/calendario';
import { ordenarEquipos, type EquipoPanel } from '@/lib/gestion/categorias';
import { opciones } from '@/lib/gestion/datos';
import { partidosEnCasa } from '@/lib/gestion/federacion';
import { diaMadrid, lunesDe, sumarDias } from '@/lib/gestion/formato';
import { tieneRol } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Instalaciones' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/instalaciones');
  const lunes = lunesDe(diaMadrid());
  const [reservas, ops, equipos, partidos] = await Promise.all([
    rpc<Reserva[]>('retuerto_admin_listar', { p_tabla: 'espacio_reservas', p_filtros: { inicio__gte: aIso(lunes, 0), inicio__lt: aIso(sumarDias(lunes, 7), 0) } }),
    opciones(['espacios']),
    rpc<EquipoPanel[]>('retuerto_admin_listar', { p_tabla: 'equipos', p_filtros: {} }),
    partidosEnCasa(),
  ]);
  const reserva = tieneRol(sesion.roles, ['presidencia', 'coordinacion']);

  return <div className={ui.page}>
    <Cabecera titulo="Instalaciones" sub={reserva
      ? 'Reparto semanal de campos y salas. Los partidos en casa entran solos desde la federación.'
      : 'Ocupación semanal de campos y salas, con los partidos en casa de la federación. Para pedir un cambio, habla con coordinación.'}>
      {puedeEscribir(sesion, 'espacios') && <BotonAnadir clave="espacios" texto="Añadir campo o sala" opciones={{}} />}
    </Cabecera>
    {reservas.error && <p className={ui.alert} role="alert">{mensajeError(reservas.error)}</p>}
    <CalendarioInstalaciones espacios={ops.espacios ?? []} equipos={ordenarEquipos(equipos.data ?? [])} partidos={partidos} inicial={reservas.data ?? []}
      lunesInicial={lunes} editable={reserva} />
    {puedeEscribir(sesion, 'espacios') && <SeccionRecurso clave="espacios" sesion={sesion} titulo="Espacios" />}
  </div>;
}
