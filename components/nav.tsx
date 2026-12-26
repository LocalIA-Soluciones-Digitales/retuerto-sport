'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { CalendarDays, ChevronDown, CircleUser, House, Menu, Shirt, Trophy } from 'lucide-react';
import { ClubMark } from './club-mark';
import styles from './nav.module.css';

/** Secciones principales: las que se ven siempre. En móvil, la barra inferior usa el icono y la etiqueta corta. */
const primary = [
  { href: '/', label: 'Inicio', short: 'Inicio', Icon: House, desktop: false, mobile: true },
  { href: '/partidos', label: 'Partidos', short: 'Partidos', Icon: CalendarDays, desktop: true, mobile: true },
  { href: '/equipos', label: 'Equipos', short: 'Equipos', Icon: Shirt, desktop: true, mobile: true },
  { href: '/clasificaciones', label: 'Clasificaciones', short: 'Tablas', Icon: Trophy, desktop: true, mobile: true },
  { href: '/jugadores', label: 'Jugadores', short: 'Jugadores', Icon: Shirt, desktop: true, mobile: false },
  { href: '/club', label: 'El club', short: 'Club', Icon: House, desktop: true, mobile: false },
  { href: '/mi-club', label: 'Mi club · acceso', short: 'Mi club', Icon: CircleUser, desktop: true, mobile: false },
];

/** Todo lo demás, dentro de «Más». Las marcadas con `mobileOnly` ya están a la vista en ordenador. */
const secondary = [
  { href: '/jugadores', label: 'Jugadores', mobileOnly: true },
  { href: '/estadisticas', label: 'Estadísticas' },
  { href: '/comparar', label: 'Comparar jugadores' },
  { href: '/familias', label: 'Familias' },
  { href: '/anuncios', label: 'Anuncios' },
  { href: '/club', label: 'El club', mobileOnly: true },
  { href: '/ajustes', label: 'Ajustes e instalar la app' },
  { href: '/mi-club', label: 'Mi club · acceso', mobileOnly: true },
  { href: '/gestion', label: 'Gestión del club' },
];

export function Brand({ crest }: { crest: string | null }) {
  return <Link href="/" className="brand" aria-label="Retuerto Sport, inicio">
    <ClubMark crest={crest} />
    <span><strong>RETUERTO SPORT</strong><small>BARAKALDO · BIZKAIA</small></span>
  </Link>;
}

export function Nav() {
  const pathname = usePathname();
  const more = useRef<HTMLDetailsElement>(null);
  const isActive = (path: string) => path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/');
  const moreActive = secondary.some(item => isActive(item.href));
  const close = () => { if (more.current) more.current.open = false; };

  // Cierra «Más» al cambiar de página, al pulsar fuera o con Escape.
  useEffect(close, [pathname]);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { if (more.current?.open && !more.current.contains(event.target as Node)) close(); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !more.current?.open) return;
      close();
      more.current.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, []);

  return <nav className={styles.nav} aria-label="Navegación principal">
    <ul className={styles.list}>
      {primary.map(({ href, label, short, Icon, desktop, mobile }) =>
        <li key={href} className={[desktop ? '' : styles.mobileOnly, mobile ? '' : styles.desktopOnly].join(' ')}>
          <Link href={href} className={styles.link} aria-current={isActive(href) ? 'page' : undefined}>
            <Icon className={styles.icon} size={20} aria-hidden />
            <span className={styles.labelLong}>{label}</span><span className={styles.labelShort}>{short}</span>
          </Link>
        </li>)}
      <li>
        <details ref={more} className={styles.more}>
          <summary className={styles.link} data-active={moreActive || undefined}>
            <Menu className={styles.icon} size={20} aria-hidden />
            <span>Más</span><ChevronDown className={styles.chevron} size={15} aria-hidden />
          </summary>
          <div className={styles.panel}>
            <p className={styles.panelTitle}>Más secciones</p>
            <ul>{secondary.map(({ href, label, mobileOnly }) =>
              <li key={href} className={mobileOnly ? styles.mobileOnly : undefined}>
                <Link href={href} aria-current={isActive(href) ? 'page' : undefined} onClick={close}>{label}</Link>
              </li>)}</ul>
          </div>
        </details>
      </li>
    </ul>
  </nav>;
}
