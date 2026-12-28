import Link from 'next/link';
import { Crest, initials } from '@/components/players';
import { Info, FileCheck, FileWarning, CalendarDays, HeartPulse, CreditCard, ArrowRight } from 'lucide-react';
import { DOCUMENTOS, ESTADO_DOC, ESTADO_MEDICO, type InicioPortal, type CargoPortal } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import type { Match } from '@/lib/models';
import { isUpcoming } from '@/lib/schedule';
import { matchUrl } from '@/lib/match-detail';
import { diaMadrid, fecha, fechaCorta, hora, euros } from '@/lib/gestion/formato';

const TONO_DOC: Record<string, string> = { pendiente: ui.aviso, entregado: ui.info, validado: ui.ok, rechazado: ui.error };
const TONO_MEDICO: Record<string, string> = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error };

export function JugadoresPanel({ inicio, pagos, matches = [], demo = false }: { inicio: InicioPortal; pagos: { cargos: CargoPortal[] } | null; matches?: Match[]; demo?: boolean }) {
  const hoy = diaMadrid();
  const base = demo ? '/mi-club-demo' : '/mi-club';
  const pertenece = (nombre: string | null, id: string) => {
    if (!nombre) return false;
    const candidatos = inicio.jugadores.filter(j => nombre === j.nombre || nombre === (j.nombre + ' ' + j.apellidos).trim());
    return candidatos.length === 1 && candidatos[0]?.id === id;
  };
  return <>
    <div>
      <h1 className={styles.titulo}>Mis jugadores</h1>
      <p className={styles.intro}>Ficha y documentación de cada jugador de la familia.</p>
    </div>
    {inicio.jugadores.length === 0 && <p className={ui.empty}>No hay jugadores asociados a tu familia. Habla con secretaría.</p>}
    <div className={styles.fichasJugadores}>
    {inicio.jugadores.map(j => {
      const pendientes = j.documentos.filter(d => d.estado === 'pendiente' || d.estado === 'rechazado' || (d.caduca && d.caduca < hoy)).length;
      const partido = matches.filter((m): m is Match & { date: string } => !!m.date && j.equipo_slug === m.teamId && isUpcoming(m) && m.status !== 'postponed' && Number.isFinite(Date.parse(m.date)) && diaMadrid(new Date(m.date)) >= hoy).sort((a,b) => Date.parse(a.date) - Date.parse(b.date))[0];
      const cita = inicio.proximas_citas.filter(c => pertenece(c.jugador,j.id) && c.estado !== 'cancelada' && Number.isFinite(Date.parse(c.inicio)) && diaMadrid(new Date(c.inicio)) >= hoy).sort((a,b) => Date.parse(a.inicio) - Date.parse(b.inicio))[0];
      const cargos = pagos?.cargos.filter(c => c.estado === 'pendiente' && pertenece(c.jugador,j.id)) ?? [];
      return <section key={j.id} className={styles.fichaJugador} aria-labelledby={`j-${j.id}`}>
      <div className={styles.fichaCabecera}>
        <span className={styles.jugadorAvatar} aria-hidden>{j.dorsal ?? initials(j.nombre + ' ' + j.apellidos)}</span>
        <div className={styles.jugadorIdentidad}>
          <h2 id={`j-${j.id}`}>{j.nombre} {j.apellidos}</h2>
          <p>{j.equipo ? j.equipo_slug && !demo ? <Link href={`/equipos/${j.equipo_slug}`}>{j.equipo}</Link> : j.equipo : 'Sin equipo asignado'}{j.dorsal != null && ` · Dorsal ${j.dorsal}`}</p>
          <span className={`${ui.badge} ${TONO_MEDICO[j.estado_medico]}`}>{ESTADO_MEDICO[j.estado_medico]}</span>
        </div>
        <Crest name="Retuerto Sport" club size={34} />
      </div>
      <div className={styles.fichaAcciones}>
        <Link href={partido && !demo ? matchUrl(partido) : base + '?jugador=' + encodeURIComponent(j.id)}><CalendarDays size={21} aria-hidden /><span><small>Próximo partido</small><strong>{partido ? 'Contra ' + (partido.clubSide === 'home' ? partido.away : partido.home) : 'Sin partido anunciado'}</strong>{partido && <small>{fechaCorta(partido.date)} · {partido.timeTbd ? 'Hora por confirmar' : hora(partido.date)}</small>}</span><ArrowRight size={16} aria-hidden /></Link>
        <Link href={base + '/fisio' + (cita ? '?vista=citas' : '')}><HeartPulse size={21} aria-hidden /><span><small>Fisioterapia</small><strong>{cita ? fechaCorta(cita.inicio) + ' · ' + hora(cita.inicio) : 'Consultar o reservar cita'}</strong>{cita && <small>{cita.estado === 'confirmada' ? 'Confirmada' : 'Por confirmar'}</small>}</span><ArrowRight size={16} aria-hidden /></Link>
        <Link href={base + '/pagos'}><CreditCard size={21} aria-hidden /><span><small>Pagos del jugador</small><strong>{!pagos ? 'Consultar pagos' : cargos.length ? euros(cargos.reduce((total,c) => total + c.importe_centimos,0)) + ' pendientes' : 'Sin cargos asociados pendientes'}</strong><small>Ver pagos de la familia</small></span><ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div className={styles.docResumen} data-pendiente={pendientes > 0 || undefined}>{pendientes ? <FileWarning size={20} aria-hidden /> : <FileCheck size={20} aria-hidden />}<span><strong>Documentación</strong><small>{pendientes ? `${pendientes} ${pendientes === 1 ? 'documento requiere' : 'documentos requieren'} atención` : j.documentos.length ? 'Sin documentos pendientes de entrega' : 'Sin documentos registrados'}</small></span></div>
      {j.documentos.length ? <ul className={styles.docs} aria-label={`Documentos de ${j.nombre}`}>{j.documentos.map(d => {
        const caducado = Boolean(d.caduca && d.caduca < hoy);
        return <li key={d.tipo}>
          <div>
            <span>{DOCUMENTOS[d.tipo] ?? d.tipo}</span>
            <small className={caducado ? styles.vencido : undefined}>{d.caduca ? `${caducado ? 'Caducó' : 'Caduca'} el ${fecha(d.caduca)}` : 'Sin caducidad'}</small>
          </div>
          <span className={`${ui.badge} ${caducado ? ui.error : TONO_DOC[d.estado] ?? ui.neutro}`}>{caducado ? 'Caducado' : ESTADO_DOC[d.estado] ?? d.estado}</span>
        </li>;
      })}</ul> : <p className={ui.muted}>Sin documentos registrados.</p>}
    </section>})}
    </div>
    <p className={ui.notice}><Info size={18} aria-hidden /><span>Los documentos se entregan en secretaría (en papel o por correo). Cuando los revisemos, su estado cambiará aquí.</span></p>
  </>;
}
