import Link from 'next/link';
import { ArrowRight, Bell, CalendarDays, CalendarHeart, CircleCheck, CreditCard, FileWarning, House, MapPin, PartyPopper, Pin, Users, type LucideIcon } from 'lucide-react';
import { DOCUMENTOS, ESTADO_MEDICO, type InicioPortal, type CargoPortal } from '@/components/gestion/portal/datos';
import { Crest, initials } from '@/components/players';
import { Notificaciones } from '@/components/gestion/portal/notificaciones';
import type { Evento, Inscripcion } from '@/components/gestion/portal/eventos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import type { Match } from '@/lib/models';
import { diaMadrid, euros, fecha, fechaCorta, hora, sumarDias } from '@/lib/gestion/formato';
import { matchUrl } from '@/lib/match-detail';
import { isUpcoming } from '@/lib/schedule';

const TONO_MEDICO = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error } as const;

interface Tarea { href: string; Icon: LucideIcon; titulo: string; detalle: string; tono: 'urgente' | 'aviso' }
interface Entrada {
  id: string; dia: string; hora: string | null; titulo: string; detalle: string; href: string;
  tipo: 'partido' | 'fisio' | 'pago' | 'evento'; estado?: string; rival?: string; campo?: string; casa?: boolean;
}
type EventosAgenda = { eventos: Evento[]; inscripciones: Inscripcion[] };

function AgendaFamilia({ entradas, hoy, hasta, oportunidades, base, incompleta, jugador, diaSeleccionado }: {
  entradas: Entrada[]; hoy: string; hasta: string; oportunidades: Evento[]; base: string; incompleta: boolean; jugador?: string; diaSeleccionado?: string;
}) {
  const proximas = entradas.filter(e => e.dia <= hasta);
  const posteriores = entradas.filter(e => e.dia > hasta);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i));
  const activo = dias.includes(diaSeleccionado ?? '') ? diaSeleccionado : undefined;
  const visibles = activo ? proximas.filter(e => e.dia === activo) : proximas;
  const url = (dia?: string) => {
    const q = new URLSearchParams();
    if (jugador) q.set('jugador', jugador);
    if (dia) q.set('dia', dia);
    return base + (q.size ? '?' + q.toString() : '');
  };
  const grupos = (lista: Entrada[]) => {
    const dias = [...new Set(lista.map(e => e.dia))];
    return <div className={styles.agendaDias}>{dias.map(dia => <section key={dia} className={styles.agendaDia} aria-label={fecha(dia)}>
      <div className={styles.agendaFecha}>
        <strong>{dia.slice(-2)}</strong>
        <span>{new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'Europe/Madrid' }).format(new Date(dia + 'T12:00:00Z'))}</span>
      </div>
      <div className={styles.agendaDiaCuerpo}>
        <h3>{dia === hoy ? 'Hoy' : dia === sumarDias(hoy, 1) ? 'Mañana' : fechaCorta(dia)}</h3>
        <ul>{lista.filter(e => e.dia === dia).map(e => {
          const Icon = e.tipo === 'fisio' ? CalendarHeart : e.tipo === 'pago' ? CreditCard : e.tipo === 'evento' ? PartyPopper : CalendarDays;
          return <li key={e.id}>
            <Link href={e.href} className={styles.agendaEntrada} data-tipo={e.tipo}>
              <span className={styles.agendaIcono}>{e.rival ? <Crest name={e.rival} size={30} /> : <Icon size={20} aria-hidden />}</span>
              <span className={styles.agendaTexto}>
                <span className={styles.agendaMeta}>{e.tipo === 'partido' ? 'Partido' : e.tipo === 'fisio' ? 'Fisioterapia' : e.tipo === 'pago' ? 'Vencimiento de pago' : 'Evento'}{e.hora && <> · {e.hora}</>}</span>
                <strong>{e.titulo}</strong><small>{e.detalle}</small>
                {e.campo && <small className={styles.agendaCampo}>{e.casa ? <House size={13} aria-hidden /> : <MapPin size={13} aria-hidden />}{e.campo}</small>}
                {e.estado && <span className={styles.agendaEstado}>{e.estado}</span>}
              </span>
              <ArrowRight size={17} aria-hidden />
            </Link>
          </li>;
        })}</ul>
      </div>
    </section>)}</div>;
  };
  return <section className={styles.agendaFamiliar} aria-labelledby="agenda-titulo">
    <div className={styles.agendaCabecera}>
      <div><h2 className={styles.seccionTitulo} id="agenda-titulo">Agenda familiar</h2><p>{fechaCorta(hoy)} – {fechaCorta(hasta)}</p></div>
      <CalendarDays size={25} aria-hidden />
    </div>
    <div className={styles.agendaSemana}>
      <div className={styles.agendaSemanaTitulo}><span>Próximos 7 días</span><Link href={url()} scroll={false} aria-current={!activo ? 'true' : undefined}>Ver toda la semana</Link></div>
      <div className={styles.agendaCalendario} role="group" aria-label="Filtrar agenda por día">
        {dias.map(d => {
          const cantidad = proximas.filter(e => e.dia === d).length;
          const fechaDia = new Date(d + 'T12:00:00Z');
          return <Link key={d} href={url(activo === d ? undefined : d)} scroll={false} aria-current={activo === d ? 'true' : undefined} aria-label={fechaCorta(d) + ', ' + cantidad + (cantidad === 1 ? ' actividad' : ' actividades')} className={styles.agendaCelda} data-hoy={d === hoy || undefined}>
            <span>{d === hoy ? 'Hoy' : new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'Europe/Madrid' }).format(fechaDia)}</span>
            <strong>{fechaDia.getUTCDate()}</strong><i data-actividad={cantidad > 0 || undefined} aria-hidden />
          </Link>;
        })}
      </div>
    </div>
    {incompleta && <p className={styles.agendaNota}>No se han podido consultar todos los pagos o eventos. La agenda puede estar incompleta.</p>}
    {visibles.length ? grupos(visibles) : <p className={styles.agendaVacia}>{activo ? 'No tienes actividades registradas para este día.' : 'No tienes compromisos registrados en los próximos siete días.'}</p>}
    {posteriores.length > 0 && <details className={styles.agendaMas}>
      <summary>Más adelante <span>{posteriores.length} {posteriores.length === 1 ? 'actividad' : 'actividades'}</span></summary>
      {grupos(posteriores)}
    </details>}
    {oportunidades.length > 0 && <div className={styles.agendaOportunidades}>
      <h3>Inscripciones abiertas</h3>
      {oportunidades.map(e => <Link key={e.id} href={`${base}/eventos`} className={styles.agendaOportunidad}>
        <PartyPopper size={20} aria-hidden /><span><strong>{e.titulo}</strong><small>{fechaCorta(e.inicio)}{e.lugar ? ` · ${e.lugar}` : ''}</small></span><ArrowRight size={17} aria-hidden />
      </Link>)}
    </div>}
  </section>;
}

export function InicioPanel({ tutor, datos, pagos, matches, eventos, demo = false, jugadorId, diaSeleccionado }: {
  tutor: string; datos: InicioPortal; pagos: { cargos: CargoPortal[] } | null; matches: Match[];
  loteria: { sorteos: { id: string }[]; pedidos: { estado: string }[] } | null;
  eventos: EventosAgenda | null; demo?: boolean; jugadorId?: string; diaSeleccionado?: string;
}) {
  const base = demo ? '/mi-club-demo' : '/mi-club';
  const hoy = diaMadrid();
  const hasta = sumarDias(hoy, 6);
  const nombre = tutor.replace(/^Tutor\s+/, '').split(' ')[0];
  const seleccionado = datos.jugadores.find(j => j.id === jugadorId);
  const jugadoresVisibles = seleccionado ? [seleccionado] : datos.jugadores;
  // Algunas RPC solo devuelven un nombre: si es ambiguo o no está asociado,
  // mantenemos el dato visible como familiar en vez de atribuírselo a otro jugador.
  const pertenece = (nombre: string | null) => {
    if (!seleccionado || !nombre) return true;
    const coincidencias = datos.jugadores.filter(j => nombre === j.nombre || nombre === (j.nombre + ' ' + j.apellidos).trim());
    return coincidencias.length !== 1 || coincidencias[0]?.id === seleccionado.id;
  };
  const pendientes = pagos?.cargos.filter(c => c.estado === 'pendiente' && pertenece(c.jugador)) ?? [];
  const importePendiente = seleccionado && pagos ? pendientes.reduce((total, c) => total + c.importe_centimos, 0) : datos.pendiente_centimos;
  const vencidos = pendientes.filter(c => c.vence && c.vence < hoy).length;
  const documentos = jugadoresVisibles.flatMap(j => j.documentos
    .filter(d => d.estado === 'pendiente' || d.estado === 'rechazado' || (d.caduca && d.caduca < hoy))
    .map(d => `${DOCUMENTOS[d.tipo] ?? d.tipo} de ${j.nombre}`));
  const tareas: Tarea[] = [
    ...(importePendiente > 0 ? [{ href: `${base}/pagos`, Icon: CreditCard, titulo: `Consultar pagos · ${euros(importePendiente)}`,
      detalle: pagos ? `${pendientes.length} ${pendientes.length === 1 ? 'cargo pendiente' : 'cargos pendientes'}${vencidos ? ` · ${vencidos} ${vencidos === 1 ? 'vencido' : 'vencidos'}` : ''}` : 'Consultar pagos pendientes', tono: vencidos ? 'urgente' as const : 'aviso' as const }] : []),
    ...(documentos.length ? [{ href: `${base}/jugadores`, Icon: FileWarning, titulo: `${documentos.length} ${documentos.length === 1 ? 'documento requiere' : 'documentos requieren'} atención`,
      detalle: documentos.slice(0, 2).join(', ') + (documentos.length > 2 ? '…' : ''), tono: 'aviso' as const }] : []),
  ];

  const entradas: Entrada[] = [];
  const fechaValida = (valor: string | null | undefined): valor is string => !!valor && Number.isFinite(Date.parse(valor));
  // Varios hermanos del mismo equipo aparecen juntos en cada partido.
  for (const m of matches) {
    if (!fechaValida(m.date) || !isUpcoming(m) || m.status === 'postponed') continue;
    const jugadores = jugadoresVisibles.filter(j => j.equipo_slug === m.teamId);
    if (!jugadores.length) continue;
    const dia = diaMadrid(new Date(m.date));
    if (dia < hoy || dia > sumarDias(hoy, 30)) continue;
    const rival = m.clubSide === 'home' ? m.away : m.home;
    entradas.push({ id: `partido-${m.id}`, dia, hora: m.timeTbd ? null : hora(m.date), titulo: rival && !/por confirmar/i.test(rival) ? `Contra ${rival}` : 'Rival por confirmar',
      detalle: jugadores.map(j => `${j.nombre}${j.equipo ? ` (${j.equipo})` : ''}`).join(', '), href: demo ? `${base}/jugadores` : matchUrl(m),
      tipo: 'partido', rival, campo: `${m.clubSide === 'home' ? 'En casa' : 'Fuera'} · ${m.venue || 'Campo por confirmar'}`, casa: m.clubSide === 'home',
      estado: m.timeTbd ? 'Hora por confirmar' : m.confirmation === 'confirmed' ? undefined : 'Horario provisional' });
  }
  for (const c of datos.proximas_citas) {
    if (!fechaValida(c.inicio) || c.estado === 'cancelada' || !pertenece(c.jugador)) continue;
    entradas.push({ id: `fisio-${c.id}`, dia: diaMadrid(new Date(c.inicio)), hora: hora(c.inicio), titulo: c.tipo || 'Cita de fisioterapia',
      detalle: c.jugador || 'Jugador de la familia', href: `${base}/fisio?vista=citas`, tipo: 'fisio', estado: c.estado === 'confirmada' ? 'Confirmada' : 'Por confirmar' });
  }
  for (const p of pendientes) {
    if (!fechaValida(p.vence)) continue;
    entradas.push({ id: `pago-${p.id}`, dia: p.vence.slice(0, 10), hora: null, titulo: p.concepto, detalle: [p.jugador, euros(p.importe_centimos)].filter(Boolean).join(' · '),
      href: `${base}/pagos`, tipo: 'pago' });
  }
  for (const e of eventos?.eventos ?? []) {
    if (!fechaValida(e.inicio)) continue;
    const inscripciones = eventos?.inscripciones.filter(i => i.evento_id === e.id && (!seleccionado || i.jugador_id === seleccionado.id)) ?? [];
    for (const i of inscripciones) {
      entradas.push({ id: `evento-${i.id}`, dia: diaMadrid(new Date(e.inicio)), hora: hora(e.inicio), titulo: e.titulo,
        detalle: [i.jugador, e.lugar].filter(Boolean).join(' · '), href: `${base}/eventos`, tipo: 'evento',
        estado: i.estado === 'confirmada' ? 'Inscrito' : i.estado === 'lista_espera' ? 'Lista de espera' : 'Pendiente de pago' });
    }
  }
  const agenda = entradas.filter(e => e.dia >= hoy).sort((a,b) => a.dia.localeCompare(b.dia) || (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.id.localeCompare(b.id));
  const oportunidades = (eventos?.eventos ?? []).filter(e => e.abierta && fechaValida(e.inicio) && diaMadrid(new Date(e.inicio)) >= hoy &&
    !eventos?.inscripciones.some(i => i.evento_id === e.id && (!seleccionado || i.jugador_id === seleccionado.id))).sort((a,b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const nuevas = datos.notificaciones.filter(n => !n.leida).length;

  return <div className={styles.inicioPanel}>
    <div className={styles.bienvenida}>
      <div><h1 className={styles.titulo}>Hola{nombre ? `, ${nombre}` : ''}</h1></div>
      {nuevas > 0 && <a className={styles.novedadesLink} href="#notificaciones"><Bell size={18} aria-hidden /><span>{nuevas} {nuevas === 1 ? 'novedad' : 'novedades'}</span></a>}
    </div>
    {datos.jugadores.length > 1 && <section className={styles.selectorFamilia} aria-label="Filtrar el inicio por jugador">
      <Link href={base} scroll={false} aria-current={!seleccionado ? 'true' : undefined}><Users size={20} aria-hidden /><span>Todos</span></Link>
      {datos.jugadores.map(j => <Link key={j.id} href={base + '?jugador=' + encodeURIComponent(j.id)} scroll={false} aria-current={seleccionado?.id === j.id ? 'true' : undefined}>
        <span className={styles.selectorAvatar} aria-hidden>{j.dorsal ?? initials(j.nombre + ' ' + j.apellidos)}</span><span>{j.nombre}{datos.jugadores.some(o => o.id !== j.id && o.nombre === j.nombre) ? ' ' + j.apellidos : ''}<small>{j.equipo}</small></span>
      </Link>)}
    </section>}
    <div className={styles.panelColumnas}>
      <div className={styles.panelPrincipal}>
        {tareas.length ? <section className={styles.tareas} aria-labelledby="tareas">
          <h2 className={styles.tareasTitulo} id="tareas">Pendiente de tu atención <span className={styles.contador}>{tareas.length}</span></h2>
          <ul>{tareas.map(t => <li key={t.href}><Link href={t.href} className={styles.tarea} data-tono={t.tono}>
            <i aria-hidden><t.Icon size={20} /></i><span><strong>{t.titulo}</strong><small>{t.detalle}</small></span><ArrowRight size={18} aria-hidden />
          </Link></li>)}</ul>
        </section> : <p className={styles.alDia}><CircleCheck size={20} aria-hidden /><span><strong>{!pagos ? 'Consulta el estado de tus pagos.' : seleccionado ? 'Sin tareas pendientes para esta selección.' : 'Pagos y documentación al día.'}</strong></span></p>}
        <AgendaFamilia entradas={agenda} hoy={hoy} hasta={hasta} oportunidades={oportunidades} base={base} incompleta={!pagos || !eventos} jugador={seleccionado?.id} diaSeleccionado={diaSeleccionado} />
        <section className={styles.jugadoresCompactos} aria-labelledby="jugadores">
          <div className={styles.cabeceraSeccion}><h2 className={styles.seccionTitulo} id="jugadores">Mis jugadores</h2><Link href={seleccionado ? `${base}/jugadores#j-${seleccionado.id}` : `${base}/jugadores`}>Ver fichas <ArrowRight size={15} aria-hidden /></Link></div>
          {datos.jugadores.length ? <ul>{jugadoresVisibles.map(j => <li key={j.id}><Link href={`${base}/jugadores#j-${j.id}`} className={styles.jugadorFila}>
            <span className={styles.jugadorAvatar} aria-hidden>{j.dorsal ?? initials(j.nombre + ' ' + j.apellidos)}</span>
            <span><strong>{j.nombre} {j.apellidos}</strong><small>{j.equipo || 'Sin equipo asignado'}{j.dorsal != null && ` · Dorsal ${j.dorsal}`}</small></span>
            <span className={`${ui.badge} ${TONO_MEDICO[j.estado_medico]}`}>{ESTADO_MEDICO[j.estado_medico]}</span>
            <ArrowRight size={16} aria-hidden />
          </Link></li>)}</ul> : <p className={ui.empty}>Todavía no hay jugadores en tu ficha. Habla con secretaría.</p>}
        </section>
      </div>
      <aside className={styles.panelLateral} aria-label="Comunicaciones del club">
        <section className={styles.accionesRapidas} aria-label="Acciones rápidas">
          <Link href={`${base}/fisio`}><CalendarHeart size={20} aria-hidden /><span>Reservar fisio</span><ArrowRight size={16} aria-hidden /></Link>
          <Link href={`${base}/eventos`}><PartyPopper size={20} aria-hidden /><span>Ver actividades</span><ArrowRight size={16} aria-hidden /></Link>
        </section>
        {datos.avisos.length > 0 && <section className={ui.section} aria-labelledby="avisos">
          <h2 className={styles.seccionTitulo} id="avisos">Avisos del club</h2>
          <div className={styles.avisosCompactos}>{datos.avisos.map(a => <article key={a.id} className={styles.avisoCompacto}>
            <h3>{a.fijado && <Pin size={15} aria-label="Fijado" />}{a.titulo}</h3>
            <small>{a.equipo ?? 'Todo el club'} · {fecha(a.created_at)}</small>
            {a.cuerpo && <p>{a.cuerpo}</p>}
          </article>)}</div>
        </section>}
        <Notificaciones lista={datos.notificaciones} demo={demo} />
        {!datos.avisos.length && !datos.notificaciones.length && <section className={styles.vacioComunicaciones}>
          <Bell size={25} aria-hidden /><h2 className={styles.seccionTitulo}>Comunicaciones</h2><p>No tienes avisos ni novedades del club por ahora.</p>
        </section>}
      </aside>
    </div>
  </div>;
}
