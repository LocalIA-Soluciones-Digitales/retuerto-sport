import type { Metadata } from 'next';
import Link from 'next/link';
import { Info, TriangleAlert } from 'lucide-react';
import { DOCUMENTOS, ESTADO_DOC, ESTADO_MEDICO, portalInicio } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Mis jugadores' };

const TONO_DOC: Record<string, string> = { pendiente: ui.aviso, entregado: ui.info, validado: ui.ok, rechazado: ui.error };
const TONO_MEDICO: Record<string, string> = { apto: ui.ok, recuperacion: ui.aviso, lesionado: ui.error };

export default async function Jugadores() {
  await exigirFamilia('/mi-club/jugadores');
  const inicio = await portalInicio();
  if (!inicio) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus jugadores. Inténtalo de nuevo.</p>;
  const hoy = diaMadrid();
  return <>
    <div>
      <h1 className={styles.titulo}>Mis jugadores</h1>
      <p className={styles.intro}>Ficha y documentación de cada jugador de la familia.</p>
    </div>
    {inicio.jugadores.length === 0 && <p className={ui.empty}>No hay jugadores asociados a tu familia. Habla con secretaría.</p>}
    {inicio.jugadores.map(j => <section key={j.id} className={styles.tarjeta} aria-labelledby={`j-${j.id}`}>
      <div className={styles.filaEntre}>
        <h2 id={`j-${j.id}`} style={{ fontSize: 20 }}>{j.nombre} {j.apellidos}{j.dorsal != null && <span className={ui.muted}> · {j.dorsal}</span>}</h2>
        <span className={`${ui.badge} ${TONO_MEDICO[j.estado_medico]}`}>{ESTADO_MEDICO[j.estado_medico]}</span>
      </div>
      <p className={styles.tarjetaMeta}>{j.equipo
        ? j.equipo_slug ? <Link href={`/equipos/${j.equipo_slug}`}>{j.equipo}</Link> : j.equipo
        : 'Sin equipo asignado'}</p>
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
    </section>)}
    <p className={ui.notice}><Info size={18} aria-hidden /><span>Los documentos se entregan en secretaría (en papel o por correo). Cuando los revisemos, su estado cambiará aquí.</span></p>
  </>;
}
