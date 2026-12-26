'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Check } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { fechaHora } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';

interface Notificacion { id: string; titulo: string; cuerpo: string; enlace: string | null; leida: boolean; created_at: string }

export function Notificaciones({ lista }: { lista: Notificacion[] }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const nuevas = lista.filter(n => !n.leida).length;
  const visibles = lista.slice(0, 6);
  if (!visibles.length) return null;
  return <section className={ui.section} aria-labelledby="notificaciones">
    <div className={styles.filaEntre}>
      <h2 className={ui.sectionTitle} id="notificaciones">Novedades {nuevas > 0 && <span className={styles.contador}>{nuevas}</span>}</h2>
      {nuevas > 0 && <button className={`${ui.btnGhost} ${ui.small}`} disabled={pendiente}
        onClick={() => empezar(async () => { await accion('retuerto_portal_notificaciones_leidas'); router.refresh(); })}>
        <Check size={15} aria-hidden />Marcar como leídas
      </button>}
    </div>
    <div className={ui.list}>{visibles.map(n => {
      const contenido = <><strong>{n.titulo}</strong><span>{n.cuerpo}</span><span>{fechaHora(n.created_at)}</span></>;
      return n.enlace
        ? <Link key={n.id} href={n.enlace} className={styles.notif} data-nueva={!n.leida || undefined}>{contenido}</Link>
        : <div key={n.id} className={styles.notif} data-nueva={!n.leida || undefined}>{contenido}</div>;
    })}</div>
  </section>;
}
