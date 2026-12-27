'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarHeart, CreditCard, House, IdCard, PartyPopper, ShoppingBag, Ticket, Users } from 'lucide-react';
import styles from './portal.module.css';

const ENLACES = [
  { href: '/mi-club', label: 'Inicio', Icon: House },
  { href: '/mi-club/fisio', label: 'Fisio', Icon: CalendarHeart },
  { href: '/mi-club/loteria', label: 'Lotería', Icon: Ticket },
  { href: '/mi-club/socio', label: 'Socio', Icon: IdCard },
  { href: '/mi-club/pagos', label: 'Pagos', Icon: CreditCard },
  { href: '/mi-club/tienda', label: 'Tienda', Icon: ShoppingBag },
  { href: '/mi-club/eventos', label: 'Eventos', Icon: PartyPopper },
  { href: '/mi-club/jugadores', label: 'Mis jugadores', Icon: Users },
];

export function Subnav({ pendientes }: { pendientes: number }) {
  const pathname = usePathname();
  return <nav className={styles.subnav} aria-label="Secciones de Mi club">
    {ENLACES.map(({ href, label, Icon }) => {
      const activo = href === '/mi-club' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
      return <Link key={href} href={href} aria-current={activo ? 'page' : undefined}>
        <Icon size={17} aria-hidden />{label}
        {href === '/mi-club/pagos' && pendientes > 0 && <span className={styles.contador} aria-label={`${pendientes} pendientes`}>{pendientes}</span>}
      </Link>;
    })}
  </nav>;
}
