import Link from 'next/link';
import { ArrowRight, CalendarHeart, Pin, TriangleAlert } from 'lucide-react';
import { DOCUMENTOS, ESTADO_MEDICO, portalInicio } from '@/components/gestion/portal/datos';
import { Notificaciones } from '@/components/gestion/portal/notificaciones';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, euros, fecha, fechaCorta, hora } from '@/lib/gestion/formato';
import { exigirFamilia } from '@/lib/gestion/sesion';

const TONO_MEDICO = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error } as const;

export default async function MiClub() {
  const sesion = await exigirFamilia();
  const datos = await portalInicio();
  if (!datos) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus datos. Inténtalo de nuevo en un momento.</p>;
  const hoy = diaMadrid();
  const nombre = sesion.familia.tutor.replace(/^Tutor\s+/, '').split(' ')[0];

  return <>
    <div>
      <h1 className={styles.titulo}>Hola{nombre ? `, ${nombre}` : ''}</h1>
      <p className={styles.intro}>Todo lo de tu familia en el club: citas con fisio, lotería, pagos, tienda e inscripciones.</p>
    </div>

    {datos.pendiente_centimos > 0 && <div className={styles.destacado}>
      <p><span>Tienes pendiente de pago</span><strong>{euros(datos.pendiente_centimos)}</strong></p>
      <Link className={ui.btn} href="/mi-club/pagos">Ver y pagar <ArrowRight size={17} aria-hidden /></Link>
    </div>}

    <Notificaciones lista={datos.notificaciones} />

    <section className={ui.section} aria-labelledby="citas">
      <div className={styles.filaEntre}>
        <h2 className={ui.sectionTitle} id="citas">Próximas citas de fisio</h2>
        <Link className={`${ui.btnSec} ${ui.small}`} href="/mi-club/fisio"><CalendarHeart size={15} aria-hidden />Pedir cita</Link>
      </div>
      {datos.proximas_citas.length ? <ul className={ui.list}>{datos.proximas_citas.map(c => <li key={c.id} className={ui.listItem}>
        <div><p className={ui.listTitle}>{fechaCorta(c.inicio)} · {hora(c.inicio)}</p><p className={ui.listMeta}>{c.jugador} · {c.tipo}</p></div>
        <span className={`${ui.badge} ${c.estado === 'confirmada' ? ui.ok : ui.aviso}`}>{c.estado === 'confirmada' ? 'Confirmada' : 'Por confirmar'}</span>
      </li>)}</ul> : <p className={ui.empty}>No tienes citas próximas.</p>}
    </section>

    <section className={ui.section} aria-labelledby="jugadores">
      <h2 className={ui.sectionTitle} id="jugadores">Tus jugadores</h2>
      {datos.jugadores.length ? <div className={styles.tarjetas}>{datos.jugadores.map(j => {
        const problemas = j.documentos.filter(d => d.estado === 'pendiente' || d.estado === 'rechazado' || (d.caduca && d.caduca < hoy));
        return <article key={j.id} className={styles.tarjeta}>
          <div className={styles.filaEntre}>
            <h3>{j.nombre} {j.apellidos}</h3>
            <span className={`${ui.badge} ${TONO_MEDICO[j.estado_medico]}`}>{ESTADO_MEDICO[j.estado_medico]}</span>
          </div>
          <p className={styles.tarjetaMeta}>
            {j.equipo ? j.equipo_slug ? <Link href={`/equipos/${j.equipo_slug}`}>{j.equipo}</Link> : j.equipo : 'Sin equipo asignado'}
            {j.dorsal != null && ` · dorsal ${j.dorsal}`}
          </p>
          {problemas.length > 0
            ? <p className={ui.alert} style={{ padding: '8px 10px', fontSize: 13 }}><TriangleAlert size={15} aria-hidden />
              <span>{problemas.map(d => `${DOCUMENTOS[d.tipo] ?? d.tipo}${d.caduca && d.caduca < hoy ? ` (caducó el ${fecha(d.caduca)})` : ''}`).join(', ')}</span></p>
            : <p className={styles.tarjetaMeta}>Documentación al día.</p>}
        </article>;
      })}</div> : <p className={ui.empty}>Todavía no hay jugadores en tu ficha. Habla con secretaría.</p>}
    </section>

    <section className={ui.section} aria-labelledby="avisos">
      <h2 className={ui.sectionTitle} id="avisos">Avisos del club</h2>
      {datos.avisos.length ? <div className={ui.list}>{datos.avisos.map(a => <article key={a.id} className={`${styles.tarjeta} ${styles.aviso}`}>
        <div className={styles.filaEntre}>
          <h3>{a.fijado && <Pin size={15} aria-label="Fijado" style={{ marginRight: 6, verticalAlign: '-2px' }} />}{a.titulo}</h3>
          <span className={ui.muted} style={{ fontSize: 13 }}>{a.equipo ?? 'Todo el club'} · {fecha(a.created_at)}</span>
        </div>
        {a.cuerpo && <p>{a.cuerpo}</p>}
      </article>)}</div> : <p className={ui.empty}>No hay avisos.</p>}
    </section>
  </>;
}
