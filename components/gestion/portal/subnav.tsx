'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { CalendarHeart, CreditCard, House, IdCard, PartyPopper, ShoppingBag, Ticket, Users, Grid2X2 } from 'lucide-react';
import styles from './portal.module.css';

const ENLACES = [
  { href: '/mi-club', label: 'Inicio', Icon: House },
  { href: '/mi-club/fisio', label: 'Fisio', Icon: CalendarHeart },
  { href: '/mi-club/pagos', label: 'Pagos', Icon: CreditCard },
  { href: '/mi-club/jugadores', label: 'Jugadores', Icon: Users },
  { href: '/mi-club/loteria', label: 'Lotería', Icon: Ticket },
  { href: '/mi-club/eventos', label: 'Eventos', Icon: PartyPopper },
  { href: '/mi-club/tienda', label: 'Tienda', Icon: ShoppingBag },
  { href: '/mi-club/socio', label: 'Socio', Icon: IdCard },
];

export function Subnav({ pendientes, demo = false }: { pendientes: number; demo?: boolean }) {
  const pathname = usePathname();
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === pathname;
  const enlaces = ENLACES.map(e => {
    const href = demo ? e.href.replace('/mi-club', '/mi-club-demo') : e.href;
    const activo = e.href === '/mi-club' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
    return { ...e, href, activo };
  });
  const principal = enlaces.slice(0, 4);
  const secundarios = enlaces.slice(4);
  const actual = secundarios.find(e => e.activo);
  const enlace = ({ href, label, Icon, activo }: typeof enlaces[number]) => <Link key={href} href={href} aria-current={activo ? 'page' : undefined} onClick={() => setAbiertoEn(null)}>
    <Icon size={19} aria-hidden /><span>{label}</span>
    {label === 'Pagos' && pendientes > 0 && <span className={styles.contador} aria-label={`${pendientes} pendientes`}>{pendientes}</span>}
  </Link>;
  return <nav className={styles.subnav} aria-label="Secciones de Mi club" data-abierto={abierto || undefined}>
    {principal.map(enlace)}
    <button className={styles.navMas} type="button" aria-expanded={abierto} aria-controls="mi-club-mas" data-activo={!!actual || undefined} onClick={() => setAbiertoEn(abierto ? null : pathname)}>
      <Grid2X2 size={19} aria-hidden /><span>{actual?.label ?? 'Más'}</span>
    </button>
    <div className={styles.navSecundaria} id="mi-club-mas">{secundarios.map(enlace)}</div>
  </nav>;
}
