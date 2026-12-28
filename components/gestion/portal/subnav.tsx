'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { CalendarHeart, CreditCard, House, IdCard, PartyPopper, ShoppingBag, Ticket, Users } from 'lucide-react';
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
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const container = nav.current;
    const active = container?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!container || !active) return;
    if (active.offsetLeft < container.scrollLeft || active.offsetLeft + active.offsetWidth > container.scrollLeft + container.clientWidth) {
      container.scrollLeft = Math.max(0, active.offsetLeft - 12);
    }
  }, [pathname]);
  return <nav ref={nav} className={styles.subnav} aria-label="Secciones de Mi club">
    {ENLACES.map(({ href: realHref, label, Icon }) => {
      const href = demo ? realHref.replace('/mi-club', '/mi-club-demo') : realHref;
      const activo = realHref === '/mi-club' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
      return <Link key={href} href={href} aria-current={activo ? 'page' : undefined}>
        <Icon size={17} aria-hidden />{label}
        {realHref === '/mi-club/pagos' && pendientes > 0 && <span className={styles.contador} aria-label={`${pendientes} pendientes`}>{pendientes}</span>}
      </Link>;
    })}
  </nav>;
}
