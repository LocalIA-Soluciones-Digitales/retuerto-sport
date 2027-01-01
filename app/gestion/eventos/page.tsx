import type { Metadata } from 'next';
import { CalendarDays, Hourglass, ListOrdered, Users } from 'lucide-react';
import { Eventos, type Evento, type Inscripcion } from '@/components/gestion/club/eventos';
import { BotonAnadir } from '@/components/gestion/editor';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { plural } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid, fechaCorta } from '@/lib/gestion/formato';
import { puedeVer } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Eventos y campus' };

const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/eventos');
  // Comunicación ve los eventos pero no quién se apunta: ahí las inscripciones llegan con error y no se enseñan.
  const [ev, ins, ops] = await Promise.all([listar<Evento>('eventos'), listar<Inscripcion>('inscripciones'), opciones(['equipos', 'jugadores', 'familias', 'eventos'])]);
  const hoy = diaMadrid(), eventos = ev.data ?? [], inscripciones = ins.error ? null : ins.data ?? [], escribir = puedeEscribir(sesion, 'eventos');
  const proximos = eventos.filter(e => diaMadrid(new Date(e.fin ?? e.inicio)) >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio)), ids = new Set(proximos.map(e => e.id));
  const n = (...x: string[]) => (inscripciones ?? []).filter(i => ids.has(i.evento_id) && x.includes(i.estado)).length;
  const abiertos = proximos.filter(e => e.publicado && e.inscripcion_abierta && (!e.cierre_inscripcion || e.cierre_inscripcion >= hoy)).length;
  return <div className={ui.page}>
    <Cabecera titulo="Eventos y campus" sub="Campus, torneos, viajes y cenas. Con la inscripción abierta, las familias se apuntan y pagan desde «Mi club».">
      {escribir && <BotonAnadir clave="eventos" texto="Añadir evento" opciones={ops} />}
    </Cabecera>
    {ev.error ? <p className={ui.alert} role="alert">{mensajeError(ev.error)}</p> : <>
      <Kpis items={[
        { texto: 'Próximos eventos', valor: proximos.length, nota: proximos[0] ? `El primero, ${fechaCorta(proximos[0].inicio)}` : 'Ninguno a la vista', color: '#c05a00', Icono: CalendarDays },
        { texto: 'Con inscripción abierta', valor: abiertos, nota: 'Las familias pueden apuntarse', color: '#157a43', Icono: ListOrdered },
        ...(inscripciones ? [
          { texto: 'Apuntados', valor: n('confirmada', 'pendiente_pago'), nota: n('lista_espera') ? `Y ${n('lista_espera')} en lista de espera` : 'En los próximos eventos', color: '#1763c6', Icono: Users },
          { texto: 'Sin pagar', valor: n('pendiente_pago'), nota: n('pendiente_pago') ? plural(n('pendiente_pago'), 'plaza por cobrar', 'plazas por cobrar') : 'Todo cobrado', color: '#b87708', Icono: Hourglass, alerta: n('pendiente_pago') > 0 },
        ] : []),
      ]} />
      <Eventos eventos={eventos} inscripciones={inscripciones} opciones={ops} puedeEscribir={escribir} puedeInscribir={puedeEscribir(sesion, 'inscripciones')} verCobros={puedeVer(sesion.roles, '/gestion/cobros')} />
    </>}
  </div>;
}
