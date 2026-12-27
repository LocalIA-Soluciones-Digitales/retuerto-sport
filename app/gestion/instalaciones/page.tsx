import type { Metadata } from 'next';
import { CalendarioInstalaciones, type Reserva } from '@/components/gestion/calendario/instalaciones';
import { Cabecera, puedeEscribir, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { aIso } from '@/lib/gestion/calendario';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid, lunesDe, sumarDias } from '@/lib/gestion/formato';
import { tieneRol } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Instalaciones' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/instalaciones');
  const lunes = lunesDe(diaMadrid());
  const [reservas, ops] = await Promise.all([
    rpc<Reserva[]>('retuerto_admin_listar', { p_tabla: 'espacio_reservas', p_filtros: { inicio__gte: aIso(lunes, 0), inicio__lt: aIso(sumarDias(lunes, 7), 0) } }),
    opciones(['espacios', 'equipos']),
  ]);
  const coordinacion = tieneRol(sesion.roles, ['coordinacion']);

  return <div className={ui.page}>
    <Cabecera titulo="Instalaciones" sub={coordinacion
      ? 'Reparto semanal de campos y salas. Los campos divisibles se reservan por mitades.'
      : 'Ocupación semanal de campos y salas. Para pedir un cambio, habla con coordinación.'} />
    {reservas.error && <p className={ui.alert} role="alert">{mensajeError(reservas.error)}</p>}
    <CalendarioInstalaciones espacios={ops.espacios ?? []} equipos={ops.equipos ?? []} inicial={reservas.data ?? []}
      lunesInicial={lunes} editable={coordinacion} />
    {puedeEscribir(sesion, 'espacios') && <SeccionRecurso clave="espacios" sesion={sesion} titulo="Espacios" />}
  </div>;
}
