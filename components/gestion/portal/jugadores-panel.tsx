import Link from 'next/link';
import { Crest, initials } from '@/components/players';
import { Info, FileCheck, FileWarning } from 'lucide-react';
import { DOCUMENTOS, ESTADO_DOC, ESTADO_MEDICO, type InicioPortal } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, fecha } from '@/lib/gestion/formato';

const TONO_DOC: Record<string, string> = { pendiente: ui.aviso, entregado: ui.info, validado: ui.ok, rechazado: ui.error };
const TONO_MEDICO: Record<string, string> = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error };

export function JugadoresPanel({ inicio, demo = false }: { inicio: InicioPortal; demo?: boolean }) {
  const hoy = diaMadrid();
  return <>
    <div>
      <h1 className={styles.titulo}>Mis jugadores</h1>
      <p className={styles.intro}>Ficha y documentación de cada jugador de la familia.</p>
    </div>
    {inicio.jugadores.length === 0 && <p className={ui.empty}>No hay jugadores asociados a tu familia. Habla con secretaría.</p>}
    <div className={styles.fichasJugadores}>
    {inicio.jugadores.map(j => {
      const pendientes = j.documentos.filter(d => d.estado === 'pendiente' || d.estado === 'rechazado' || (d.caduca && d.caduca < hoy)).length;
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
