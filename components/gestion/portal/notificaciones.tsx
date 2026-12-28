'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Bell, CalendarHeart, Check, CircleCheck } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { fechaHora } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';

interface Notificacion { id: string; titulo: string; cuerpo: string; enlace: string | null; leida: boolean; created_at: string }

export function Notificaciones({ lista, demo = false }: { lista: Notificacion[]; demo?: boolean }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [leidasDemo, setLeidasDemo] = useState(false);
  const novedades = demo && leidasDemo ? lista.map(n => ({ ...n, leida: true })) : lista;
  const nuevas = novedades.filter(n => !n.leida).length;
  const visibles = novedades.slice(0, 4);
  if (!visibles.length) return null;
  return <section className={ui.section} aria-labelledby="notificaciones">
    <div className={styles.filaEntre}>
      <h2 className={ui.sectionTitle} id="notificaciones">Últimas novedades {nuevas > 0 && <span className={styles.contador}>{nuevas}</span>}</h2>
      {nuevas > 0 && <button className={`${ui.btnGhost} ${ui.small}`} disabled={pendiente}
        onClick={() => empezar(async () => { if (demo) { setLeidasDemo(true); return; } await accion('retuerto_portal_notificaciones_leidas'); router.refresh(); })}>
        <Check size={15} aria-hidden />Marcar como leídas
      </button>}
    </div>
    <div className={ui.list}>{visibles.map(n => {
      const Icono = /pago|cobro|recibido/i.test(n.titulo) ? CircleCheck : /cita|fisio/i.test(n.titulo) ? CalendarHeart : Bell;
      const contenido = <><i aria-hidden><Icono size={17} /></i><span className={styles.notifTexto}><strong>{n.titulo}</strong><span>{n.cuerpo}</span></span><time dateTime={n.created_at}>{fechaHora(n.created_at)}</time></>;
      return n.enlace
        ? <Link key={n.id} href={n.enlace} className={styles.notif} data-nueva={!n.leida || undefined}>{contenido}</Link>
        : <div key={n.id} className={styles.notif} data-nueva={!n.leida || undefined}>{contenido}</div>;
    })}</div>
  </section>;
}
