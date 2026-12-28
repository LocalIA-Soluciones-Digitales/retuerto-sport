import Link from 'next/link';
import { ArrowRight, Bell, CalendarHeart, CircleCheck, CreditCard, FileWarning, House, IdCard, MapPin, PartyPopper, Pin, ShoppingBag, Ticket, Users, type LucideIcon } from 'lucide-react';
import { DOCUMENTOS, ESTADO_MEDICO, type InicioPortal, type CargoPortal } from '@/components/gestion/portal/datos';
import { Crest, initials } from '@/components/players';
import { Notificaciones } from '@/components/gestion/portal/notificaciones';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import type { Match } from '@/lib/models';
import { dateLabel } from '@/lib/dates';
import { diaMadrid, euros, fecha, fechaCorta, hora } from '@/lib/gestion/formato';
import { matchUrl } from '@/lib/match-detail';
import { byDate, isUpcoming } from '@/lib/schedule';

const TONO_MEDICO = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error } as const;

interface Tarea { href: string; Icon: LucideIcon; titulo: string; detalle: string; tono: 'urgente' | 'aviso' }
interface Acceso { href: string; Icon: LucideIcon; titulo: string; estado: string; destacado?: boolean }

export function InicioPanel({ tutor, datos, pagos, matches, loteria, eventos, demo = false }: {
  tutor: string; datos: InicioPortal; pagos: { cargos: CargoPortal[] } | null; matches: Match[];
  loteria: { sorteos: { id: string }[]; pedidos: { estado: string }[] } | null;
  eventos: { eventos: { abierta: boolean }[] } | null; demo?: boolean;
}) {
  const base = demo ? '/mi-club-demo' : '/mi-club';
  const hoy = diaMadrid();
  const nombre = tutor.replace(/^Tutor\s+/, '').split(' ')[0];

  // Lo que hay que hacer, de más a menos urgente.
  const pendientes = pagos?.cargos.filter(c => c.estado === 'pendiente') ?? [];
  const vencidos = pendientes.filter(c => c.vence && c.vence < hoy).length;
  const documentos = datos.jugadores.flatMap(j => j.documentos
    .filter(d => d.estado === 'pendiente' || d.estado === 'rechazado' || (d.caduca && d.caduca < hoy))
    .map(d => `${DOCUMENTOS[d.tipo] ?? d.tipo} de ${j.nombre}`));
  const porConfirmar = datos.proximas_citas.filter(c => c.estado !== 'confirmada');
  const tareas: Tarea[] = [
    ...(datos.pendiente_centimos > 0 ? [{ href: `${base}/pagos`, Icon: CreditCard, titulo: `Pagar ${euros(datos.pendiente_centimos)}`,
      detalle: `${pendientes.length} ${pendientes.length === 1 ? 'cargo pendiente' : 'cargos pendientes'}${vencidos ? ` · ${vencidos} ya ${vencidos === 1 ? 'vencido' : 'vencidos'}` : ''}`, tono: vencidos ? 'urgente' as const : 'aviso' as const }] : []),
    ...(documentos.length ? [{ href: `${base}/jugadores`, Icon: FileWarning, titulo: `${documentos.length} ${documentos.length === 1 ? 'documento por entregar' : 'documentos por entregar'}`,
      detalle: documentos.slice(0, 2).join(', ') + (documentos.length > 2 ? '…' : ''), tono: 'aviso' as const }] : []),
    ...(porConfirmar.length ? [{ href: `${base}/fisio`, Icon: CalendarHeart, titulo: 'Cita de fisio por confirmar',
      detalle: `${fechaCorta(porConfirmar[0].inicio)} · ${hora(porConfirmar[0].inicio)} · ${porConfirmar[0].jugador ?? ''}`, tono: 'aviso' as const }] : []),
  ];

  // Botones de cada sección con su estado en una línea.
  const cita = datos.proximas_citas[0];
  const reservas = loteria?.pedidos.filter(p => p.estado !== 'cancelado').length ?? 0;
  const abiertos = eventos?.eventos.filter(e => e.abierta).length ?? 0;
  const accesos: Acceso[] = [
    { href: `${base}/fisio`, Icon: CalendarHeart, titulo: 'Pedir cita con fisio', estado: cita ? `Próxima: ${fechaCorta(cita.inicio)}, ${hora(cita.inicio)}` : 'Elige día y hora', destacado: true },
    { href: `${base}/pagos`, Icon: CreditCard, titulo: 'Pagos', estado: datos.pendiente_centimos > 0 ? `${euros(datos.pendiente_centimos)} pendientes` : 'Todo pagado' },
    { href: `${base}/jugadores`, Icon: Users, titulo: 'Mis jugadores', estado: documentos.length ? `${documentos.length} ${documentos.length === 1 ? 'documento pendiente' : 'documentos pendientes'}` : 'Documentación al día' },
    { href: `${base}/loteria`, Icon: Ticket, titulo: 'Lotería', estado: reservas ? `${reservas} ${reservas === 1 ? 'reserva' : 'reservas'}` : loteria?.sorteos.length ? 'Reserva tus participaciones' : 'Sin lotería ahora' },
    { href: `${base}/eventos`, Icon: PartyPopper, titulo: 'Campus y eventos', estado: abiertos ? `${abiertos} con inscripción abierta` : 'Sin inscripciones abiertas' },
    { href: `${base}/tienda`, Icon: ShoppingBag, titulo: 'Tienda', estado: 'Equipación y ropa del club' },
    { href: `${base}/socio`, Icon: IdCard, titulo: datos.familia.socio ? 'Carnet de socio' : 'Hazte socio', estado: datos.familia.socio ? `Socio nº ${datos.familia.numero_socio ?? '—'}` : 'Apoya al club toda la temporada' },
  ];

  // Próximo partido del equipo de cada jugador (datos de la federación).
  const proximo = (slug: string | null) => slug
    ? matches.filter(m => m.teamId === slug && isUpcoming(m)).sort(byDate)[0]
    : undefined;

  const nuevas = datos.notificaciones.filter(n => !n.leida).length;
  return <div className={styles.inicioPanel}>
    <div className={styles.bienvenida}>
      <div>
        <h1 className={styles.titulo}>Hola{nombre ? `, ${nombre}` : ''}</h1>
        <p className={styles.intro}>Tu día a día en el Retuerto Sport.</p>
      </div>
      {nuevas > 0 && <a className={styles.novedadesLink} href="#notificaciones"><Bell size={18} aria-hidden /><span>{nuevas} {nuevas === 1 ? 'novedad' : 'novedades'}</span></a>}
    </div>
    <div className={styles.resumenFamilia} aria-label="Resumen de tu familia">
      <Link href={`${base}/pagos`} className={styles.indicador} data-pendiente={datos.pendiente_centimos > 0 || undefined}>
        <CreditCard size={19} aria-hidden /><strong>{euros(datos.pendiente_centimos)}</strong><small>Pagos pendientes</small>
      </Link>
      <Link href={`${base}/fisio`} className={styles.indicador}>
        <CalendarHeart size={19} aria-hidden /><strong>{datos.proximas_citas.length}</strong><small>{datos.proximas_citas.length === 1 ? 'Cita' : 'Citas'} de fisio</small>
      </Link>
      <Link href={`${base}/jugadores`} className={styles.indicador}>
        <Users size={19} aria-hidden /><strong>{datos.jugadores.length}</strong><small>{datos.jugadores.length === 1 ? 'Jugador' : 'Jugadores'}</small>
      </Link>
    </div>
    <div className={styles.panelColumnas}>
      <div className={styles.panelPrincipal}>
    {tareas.length > 0
      ? <section className={styles.tareas} aria-labelledby="tareas">
        <h2 className={styles.tareasTitulo} id="tareas">Pendiente de tu atención <span className={styles.contador}>{tareas.length}</span></h2>
        <ul>{tareas.map(t => <li key={t.href}>
          <Link href={t.href} className={styles.tarea} data-tono={t.tono}>
            <i aria-hidden><t.Icon size={20} /></i>
            <span><strong>{t.titulo}</strong><small>{t.detalle}</small></span>
            <ArrowRight size={18} aria-hidden />
          </Link>
        </li>)}</ul>
      </section>
      : <p className={styles.alDia}><CircleCheck size={20} aria-hidden /><span><strong>Todo al día.</strong> No tienes gestiones pendientes.</span></p>}

    <section className={styles.serviciosPanel} aria-labelledby="servicios">
      <h2 className={styles.seccionTitulo} id="servicios">Gestiones y servicios</h2>
      <nav className={styles.serviciosGrid} aria-label="Gestiones y servicios">
        {accesos.map(a => <Link key={a.href} href={a.href} className={styles.servicio} data-destacado={a.destacado || undefined}>
          <i aria-hidden><a.Icon size={22} /></i>
          <span><strong>{a.titulo}</strong><small>{a.estado}</small></span><ArrowRight size={17} aria-hidden />
        </Link>)}
      </nav>
    </section>
    <section className={ui.section} aria-labelledby="jugadores">
      <div className={styles.cabeceraSeccion}><h2 className={styles.seccionTitulo} id="jugadores">Mis jugadores</h2><Link href={`${base}/jugadores`}>Ver fichas <ArrowRight size={15} aria-hidden /></Link></div>
      {datos.jugadores.length ? <div className={styles.jugadoresPanel}>{datos.jugadores.map(j => {
        const partido = proximo(j.equipo_slug);
        const rival = partido ? (partido.clubSide === 'home' ? partido.away : partido.home) : '';
        return <article key={j.id} className={styles.jugadorCard}>
          <div className={styles.jugadorHeader}>
            <span className={styles.jugadorAvatar} aria-hidden>{j.dorsal != null ? j.dorsal : initials(j.nombre + ' ' + j.apellidos)}</span>
            <div className={styles.jugadorIdentidad}>
              <h3>{j.nombre} {j.apellidos}</h3>
              <p>{j.equipo ? j.equipo_slug && !demo ? <Link href={`/equipos/${j.equipo_slug}`}>{j.equipo}</Link> : j.equipo : 'Sin equipo asignado'}{j.dorsal != null && ` · Dorsal ${j.dorsal}`}</p>
              <span className={`${ui.badge} ${TONO_MEDICO[j.estado_medico]}`}>{ESTADO_MEDICO[j.estado_medico]}</span>
            </div>
            <Crest name="Retuerto Sport" club size={34} />
          </div>
          {partido ? <Link href={demo ? `${base}/jugadores` : matchUrl(partido)} className={styles.partidoFamilia}>
            <small>Próximo partido</small>
            <div className={styles.partidoRival}><Crest name={rival} size={36} /><strong>{/por confirmar/i.test(rival) ? 'Rival por confirmar' : rival}</strong><ArrowRight size={17} aria-hidden /></div>
            <span>{partido.date ? dateLabel(partido.date, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Fecha por confirmar'}
              {partido.date && !partido.timeTbd ? ` · ${dateLabel(partido.date, { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
            <span className={styles.partidoCampo}>{partido.clubSide === 'home' ? <House size={14} aria-hidden /> : <MapPin size={14} aria-hidden />}{partido.clubSide === 'home' ? 'En casa' : 'Fuera'} · {partido.venue || 'Campo por confirmar'}</span>
          </Link> : <p className={styles.sinPartido}>Sin próximo partido confirmado</p>}
        </article>;
      })}</div> : <p className={ui.empty}>Todavía no hay jugadores en tu ficha. Habla con secretaría.</p>}
    </section>

      </div>
      <aside className={styles.panelLateral} aria-label="Comunicaciones del club">
    {datos.avisos.length > 0 && <section className={ui.section} aria-labelledby="avisos">
      <h2 className={styles.seccionTitulo} id="avisos">Avisos del club</h2>
      <div className={ui.list}>{datos.avisos.map(a => <article key={a.id} className={`${styles.tarjeta} ${styles.aviso}`}>
        <div className={styles.filaEntre}>
          <h3>{a.fijado && <Pin size={15} aria-label="Fijado" style={{ marginRight: 6, verticalAlign: '-2px' }} />}{a.titulo}</h3>
          <span className={ui.muted} style={{ fontSize: 13 }}>{a.equipo ?? 'Todo el club'} · {fecha(a.created_at)}</span>
        </div>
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
