'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Box, Building2, CalendarDays, ChartColumn, ClipboardCheck, Clock, ExternalLink, FileText, Handshake, HandHeart, House, KeyRound,
  LogOut, Megaphone, Newspaper, Menu, PartyPopper, Receipt, Settings, Shield, Shirt, ShoppingBag, Stethoscope, Ticket, User, Users, Wallet, X,
  type LucideIcon,
  MessageCircleQuestion,
} from 'lucide-react';
import { GRUPOS, ROLES, type Grupo, type Icono, type Rol, type Seccion } from '@/lib/gestion/roles';
import { CampoAvisosSalir } from '../avisos';
import styles from './shell.module.css';

const ICONOS: Record<Icono, LucideIcon> = {
  home: House, users: Users, user: User, shirt: Shirt, calendar: CalendarDays, clipboard: ClipboardCheck, stethoscope: Stethoscope,
  heart: HandHeart, clock: Clock, wallet: Wallet, receipt: Receipt, chart: ChartColumn, ticket: Ticket, bag: ShoppingBag,
  party: PartyPopper, megaphone: Megaphone, handshake: Handshake, hands: HandHeart, box: Box, building: Building2, file: FileText,
  shield: Shield, settings: Settings, chat: MessageCircleQuestion, key: KeyRound, news: Newspaper,
};

interface Props {
  secciones: Seccion[];
  nombre: string;
  roles: Rol[];
  familia: boolean;
  local: boolean;
  salir: (form: FormData) => Promise<void>;
  children: React.ReactNode;
}

export function Shell({ secciones, nombre, roles, familia, local, salir, children }: Props) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  // Al cambiar de página se cierra el menú móvil.
  const [rutaPrevia, setRutaPrevia] = useState(pathname);
  if (rutaPrevia !== pathname) { setRutaPrevia(pathname); setAbierto(false); }
  // El menú es más alto que la pantalla: se desplaza hasta la sección abierta.
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = menu.current, actual = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !actual) return;
    const n = nav.getBoundingClientRect(), a = actual.getBoundingClientRect();
    if (a.bottom > n.bottom || a.top < n.top) nav.scrollTop += a.top - n.top - n.height / 2;
  }, [pathname, abierto]);
  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abierto]);

  // La sección activa es la de href más largo que encaje.
  const activa = secciones.find(s => s.incluye && pathname.startsWith(`${s.incluye}/`))?.href ?? [...secciones].sort((a, b) => b.href.length - a.href.length).find(s => pathname === s.href || pathname.startsWith(`${s.href}/`))?.href;
  const grupos = (Object.keys(GRUPOS) as Grupo[]).map(g => [g, secciones.filter(s => s.grupo === g)] as const).filter(([, l]) => l.length);

  return <div className={styles.shell}>
    <header className={styles.top}>
      <button className={styles.menuBtn} onClick={() => setAbierto(true)} aria-label="Abrir menú"><Menu size={22} aria-hidden /></button>
      <Link href="/gestion" className={styles.marca}><strong>RETUERTO</strong><span>Gestión</span></Link>
    </header>
    <aside className={styles.side} data-abierto={abierto || undefined} aria-label="Secciones del panel">
      <div className={styles.sideHead}>
        <Link href="/gestion" className={styles.marca}><strong>RETUERTO</strong><span>Gestión del club</span></Link>
        <button className={styles.cerrar} onClick={() => setAbierto(false)} aria-label="Cerrar menú"><X size={20} aria-hidden /></button>
      </div>
      <nav ref={menu} className={styles.nav}>
        {grupos.map(([g, lista]) => <div key={g} className={styles.grupo}>
          {GRUPOS[g] && <p className={styles.grupoTitulo}>{GRUPOS[g]}</p>}
          <ul>{lista.map(s => {
            const Icon = ICONOS[s.icono];
            return <li key={s.href}><Link href={s.href} aria-current={activa === s.href ? 'page' : undefined}><Icon size={17} aria-hidden />{s.label}</Link></li>;
          })}</ul>
        </div>)}
      </nav>
      <div className={styles.usuario}>
        {local && <span className={styles.local}>Backend local · datos ficticios</span>}
        <strong>{nombre}</strong>
        <span>{roles.map(r => ROLES[r]).join(' · ')}</span>
        <div className={styles.usuarioLinks}>
          <Link href="/gestion/cuenta">Mi cuenta</Link>
          {familia && <Link href="/mi-club">Mi club</Link>}
          <Link href="/">Web <ExternalLink size={12} aria-hidden /></Link>
          <form action={salir}><CampoAvisosSalir /><button><LogOut size={14} aria-hidden />Salir</button></form>
        </div>
      </div>
    </aside>
    {abierto && <div className={styles.velo} onClick={() => setAbierto(false)} aria-hidden />}
    <main className={styles.main} id="contenido">{children}</main>
  </div>;
}
