'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { Bell, CalendarHeart, CalendarDays, Check, ChevronRight, CreditCard, FileText, Megaphone, Inbox, TriangleAlert } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, fecha, hora, sumarDias } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';
import { PublicPush } from '@/components/push-public';

export interface Notificacion { id: string; titulo: string; cuerpo: string; enlace: string | null; leida: boolean; created_at: string }

const DemoLectura = createContext<{ leidas: boolean; marcar: () => void } | null>(null);
export function NotificacionesDemoProvider({ children }: { children: ReactNode }) {
  const [leidas, setLeidas] = useState(false);
  return <DemoLectura.Provider value={{ leidas, marcar: () => setLeidas(true) }}>{children}</DemoLectura.Provider>;
}
const clasificar = (titulo: string) => {
  if (/pago|cuota|cobro|recibo|factura|vencimiento/i.test(titulo)) return { nombre: 'Pagos', Icono: CreditCard, tipo: 'pago' };
  if (/cita|fisio/i.test(titulo)) return { nombre: 'Fisioterapia', Icono: CalendarHeart, tipo: 'fisio' };
  if (/partido|entrenamiento|horario|convocatoria/i.test(titulo)) return { nombre: 'Deportivo', Icono: CalendarDays, tipo: 'partido' };
  if (/documento|autorización|licencia/i.test(titulo)) return { nombre: 'Documentación', Icono: FileText, tipo: 'documento' };
  return { nombre: 'Club', Icono: Megaphone, tipo: 'club' };
};
const enlaceSeguro = (url: string | null) => url && /^\/(?!\/)[^\\\u0000-\u0020]*$/.test(url) ? url : null;
const ruta = (demo: boolean) => demo ? '/mi-club-demo/notificaciones' : '/mi-club/notificaciones';

export function CampanaNotificaciones({ nuevas, demo = false }: { nuevas: number; demo?: boolean }) {
  const contexto = useContext(DemoLectura);
  const contador = demo && contexto?.leidas ? 0 : nuevas;
  return <Link href={ruta(demo)} className={styles.campanaPortal} aria-label={contador ? `Notificaciones, ${contador} sin leer` : 'Notificaciones'}>
    <Bell size={21} aria-hidden />{contador > 0 && <span aria-hidden>{contador > 99 ? '99+' : contador}</span>}
  </Link>;
}

function FilaNotificacion({ n }: { n: Notificacion }) {
  const { nombre, Icono, tipo } = clasificar(n.titulo);
  const href = enlaceSeguro(n.enlace);
  const contenido = <><span className={styles.notifIcono} data-tipo={tipo}><Icono size={22} aria-hidden /></span>
    <span className={styles.notifCuerpo}><span className={styles.notifMeta}>{nombre} <time dateTime={n.created_at}>{hora(n.created_at)}</time></span>
    <strong>{n.titulo}</strong>{n.cuerpo && <span className={styles.notifMensaje}>{n.cuerpo}</span>}
    {!n.leida && <span className={styles.notifNueva}>Sin leer</span>}</span>
    {href && <ChevronRight className={styles.notifFlecha} size={19} aria-hidden />}</>;
  return <li className={styles.notifFila} data-nueva={!n.leida || undefined}>
    {href ? <Link className={styles.notifContenido} href={href}>{contenido}</Link> : <div className={styles.notifContenido}>{contenido}</div>}
  </li>;
}

export function Notificaciones({ lista, demo = false, completa = false }: { lista: Notificacion[]; demo?: boolean; completa?: boolean }) {
  const router = useRouter();
  const contexto = useContext(DemoLectura);
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'nuevas'>('todas');
  const novedades = [...lista].sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map(n => demo && contexto?.leidas ? { ...n, leida: true } : n);
  const nuevas = novedades.filter(n => !n.leida).length;
  const filtradas = filtro === 'nuevas' ? novedades.filter(n => !n.leida) : novedades;
  const visibles = completa ? filtradas : filtradas.slice(0, 2);
  const hoy = diaMadrid();
  const grupos = [...new Set(visibles.map(n => diaMadrid(new Date(n.created_at))))];
  const marcar = () => empezar(async () => {
    setError('');
    if (demo) { contexto?.marcar(); return; }
    try {
      const r = await accion('retuerto_portal_notificaciones_leidas');
      if (!r.ok) { setError(r.error ?? 'No se han podido marcar las notificaciones.'); return; }
      router.refresh();
    } catch { setError('No se han podido marcar las notificaciones. Inténtalo de nuevo.'); }
  });
  if (!completa && !lista.length) return null;
  return <section className={styles.centroNotif} aria-labelledby="notificaciones">
    <div className={styles.notifCabecera}>
      {completa ? <div><h1 className={styles.titulo} id="notificaciones">Notificaciones</h1><p className={styles.intro}>{nuevas ? `${nuevas} ${nuevas === 1 ? 'mensaje sin leer' : 'mensajes sin leer'}` : 'Estás al día'}</p></div>
        : <h2 className={styles.seccionTitulo} id="notificaciones">Últimas novedades</h2>}
      {completa ? nuevas > 0 && <button className={styles.marcarLeidas} disabled={pendiente} onClick={marcar}><Check size={17} aria-hidden />{pendiente ? 'Marcando…' : 'Marcar todas como leídas'}</button>
        : <Link className={styles.verNotificaciones} href={ruta(demo)}>Ver todas{nuevas > 0 && <span className={styles.contador}>{nuevas}</span>}<ChevronRight size={16} aria-hidden /></Link>}
    </div>
    {completa && demo && <PublicPush />}
    {completa && <div className={styles.pestanas} role="group" aria-label="Filtrar notificaciones">
      <button type="button" aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas <span>{novedades.length}</span></button>
      <button type="button" aria-pressed={filtro === 'nuevas'} onClick={() => setFiltro('nuevas')}>Sin leer <span>{nuevas}</span></button>
    </div>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    {visibles.length ? completa ? grupos.map(dia => <section key={dia} className={styles.notifGrupo}>
      <h2>{dia === hoy ? 'Hoy' : dia === sumarDias(hoy,-1) ? 'Ayer' : fecha(dia)}</h2>
      <ul className={styles.notifLista}>{visibles.filter(n => diaMadrid(new Date(n.created_at)) === dia).map(n => <FilaNotificacion key={n.id} n={n} />)}</ul>
    </section>) : <ul className={styles.notifLista}>{visibles.map(n => <FilaNotificacion key={n.id} n={n} />)}</ul>
    : <div className={styles.vacioNotificaciones}><Inbox size={32} aria-hidden /><strong>{filtro === 'nuevas' ? 'No tienes notificaciones sin leer' : 'No tienes notificaciones todavía'}</strong><p>Las novedades de tu familia aparecerán aquí.</p>{filtro === 'nuevas' && novedades.length > 0 && <button className={ui.btnSec} onClick={() => setFiltro('todas')}>Ver todas</button>}</div>}
  </section>;
}
