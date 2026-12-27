'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { CalendarDays, ChevronDown, HandHeart, House, KeyRound, Landmark, Menu, Shirt, type LucideIcon } from 'lucide-react';
import { SERVICIOS } from '../lib/servicios';
import { ClubMark } from './club-mark';
import styles from './nav.module.css';

/** Equipos agrupados por categoría para el desplegable (los prepara el layout con los datos de la federación). */
export interface TeamGroup { category: string; color: string; teams: { id: string; name: string; sub: string }[] }

interface Item { href: string; label: string; sub?: string }

const CLUB: Item[] = [
  { href: '/club#historia', label: 'Historia', sub: 'Desde 1923, el club del barrio' },
  { href: '/club#cantera', label: 'Cantera', sub: 'Formamos futbolistas' },
  { href: '/club#ibarreta', label: 'Instalaciones', sub: 'Campo de Ibarreta' },
  { href: '/club#directiva', label: 'Directiva y organigrama', sub: 'Quién es quién en el club' },
  { href: '/familias', label: 'Familias', sub: 'Guía de la temporada' },
  { href: '/anuncios', label: 'Anuncios', sub: 'Comunicados del club' },
  { href: '/club#contacto', label: 'Contacto', sub: 'Teléfonos, correo y horario' },
];

const SERVICES: Item[] = SERVICIOS.map(s => ({ href: `/servicios/${s.slug}`, label: s.titulo, sub: s.resumen }));

const MORE: (Item & { mobileOnly?: boolean })[] = [
  { href: '/clasificaciones', label: 'Clasificaciones' },
  { href: '/jugadores', label: 'Jugadores' },
  { href: '/estadisticas', label: 'Estadísticas' },
  { href: '/comparar', label: 'Comparar jugadores' },
  { href: '/club', label: 'El club', mobileOnly: true },
  { href: '/familias', label: 'Familias', mobileOnly: true },
  { href: '/anuncios', label: 'Anuncios', mobileOnly: true },
  { href: '/mi-club', label: 'Mi club · acceso', mobileOnly: true },
  { href: '/ajustes', label: 'Ajustes e instalar la app' },
  { href: '/gestion', label: 'Gestión del club' },
];

export function Brand({ crest }: { crest: string | null }) {
  return <Link href="/" className="brand">
    <ClubMark crest={crest} />
    <span><strong>RETUERTO SPORT</strong><small>BARAKALDO · BIZKAIA</small></span>
  </Link>;
}

/** Llave de acceso: lleva a la página de entrada (familias, socios y personal del club). */
export function AccessKey() {
  const pathname = usePathname();
  const dentro = pathname.startsWith('/acceso') || pathname.startsWith('/mi-club');
  return <Link href="/acceso" className={styles.key} aria-current={dentro ? 'page' : undefined} title="Acceso: Mi club y gestión">
    <KeyRound size={19} aria-hidden /><span className={styles.keyLabel}>Acceso</span>
  </Link>;
}

function Dropdown({ label, short, Icon, href, active, wide, children }: {
  label: string; short: string; Icon: LucideIcon; href: string; active: boolean; wide?: boolean; children: React.ReactNode;
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { if (ref.current) ref.current.open = false; };

  useEffect(close, [pathname]);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { if (ref.current?.open && !ref.current.contains(event.target as Node)) close(); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !ref.current?.open) return;
      close();
      ref.current.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, []);

  return <>
    {/* Móvil: enlace directo a la página de la sección. Ordenador: desplegable. */}
    <Link href={href} className={`${styles.link} ${styles.mobileLink}`} aria-current={active ? 'page' : undefined}>
      <Icon className={styles.icon} size={20} aria-hidden /><span className={styles.labelShort}>{short}</span>
    </Link>
    <details ref={ref} className={`${styles.more} ${styles.desktopMenu} ${wide ? styles.wideMenu : ''}`}
      onClick={event => { if ((event.target as HTMLElement).closest('a')) close(); }}>
      <summary className={styles.link} data-active={active || undefined}>
        <span className={styles.labelLong}>{label}</span><ChevronDown className={styles.chevron} size={15} aria-hidden />
      </summary>
      <div className={`${styles.panel} ${wide ? styles.panelWide : ''}`}>{children}</div>
    </details>
  </>;
}

function Items({ items, isActive }: { items: Item[]; isActive: (href: string) => boolean }) {
  return <ul className={styles.items}>{items.map(({ href, label, sub }) => <li key={href}>
    <Link href={href} aria-current={isActive(href) ? 'page' : undefined}>
      <span className={styles.itemLabel}>{label}</span>{sub && <span className={styles.itemSub}>{sub}</span>}
    </Link>
  </li>)}</ul>;
}

export function Nav({ teams }: { teams: TeamGroup[] }) {
  const pathname = usePathname();
  const more = useRef<HTMLDetailsElement>(null);
  const isActive = (href: string) => {
    const path = href.split('#')[0]!;
    return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/');
  };
  const closeMore = () => { if (more.current) more.current.open = false; };

  // Cierra «Más» al cambiar de página, al pulsar fuera o con Escape.
  useEffect(closeMore, [pathname]);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { if (more.current?.open && !more.current.contains(event.target as Node)) closeMore(); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !more.current?.open) return;
      closeMore();
      more.current.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, []);

  const clubActive = ['/club', '/familias', '/anuncios'].some(isActive);
  const moreActive = MORE.some(item => !item.mobileOnly && isActive(item.href));

  return <nav className={styles.nav} aria-label="Navegación principal">
    <ul className={styles.list}>
      <li className={styles.mobileOnly}>
        <Link href="/" className={styles.link} aria-current={pathname === '/' ? 'page' : undefined}>
          <House className={styles.icon} size={20} aria-hidden /><span className={styles.labelShort}>Inicio</span>
        </Link>
      </li>
      <li>
        <Link href="/partidos" className={styles.link} aria-current={isActive('/partidos') ? 'page' : undefined}>
          <CalendarDays className={styles.icon} size={20} aria-hidden />
          <span className={styles.labelLong}>Partidos</span><span className={styles.labelShort}>Partidos</span>
        </Link>
      </li>
      <li>
        <Dropdown label="Equipos" short="Equipos" Icon={Shirt} href="/equipos" active={isActive('/equipos')} wide>
          <div className={styles.panelHead}>
            <p className={styles.panelTitle}>Equipos por categoría</p>
            <Link href="/equipos" className={styles.panelAll}>Todos los equipos</Link>
            <Link href="/clasificaciones" className={styles.panelAll}>Clasificaciones</Link>
          </div>
          <div className={styles.columns}>{teams.map(group => <div key={group.category} className={styles.column} style={{ '--cat': group.color } as React.CSSProperties}>
            <p className={styles.columnTitle}>{group.category}</p>
            <ul className={styles.items}>{group.teams.map(team => <li key={team.id}>
              <Link href={`/equipos/${team.id}`} aria-current={pathname === `/equipos/${team.id}` ? 'page' : undefined}>
                <span className={styles.itemLabel}>{team.name}</span><span className={styles.itemSub}>{team.sub}</span>
              </Link>
            </li>)}</ul>
          </div>)}</div>
        </Dropdown>
      </li>
      <li className={styles.desktopOnly}>
        <Dropdown label="Club" short="Club" Icon={Landmark} href="/club" active={clubActive}>
          <p className={styles.panelTitle}>El club</p>
          <Items items={CLUB} isActive={isActive} />
        </Dropdown>
      </li>
      <li>
        <Dropdown label="Servicios" short="Servicios" Icon={HandHeart} href="/servicios" active={isActive('/servicios')}>
          <div className={styles.panelHead}>
            <p className={styles.panelTitle}>Servicios</p>
            <Link href="/servicios" className={styles.panelAll}>Todos</Link>
          </div>
          <Items items={SERVICES} isActive={isActive} />
        </Dropdown>
      </li>
      <li>
        <details ref={more} className={styles.more} onClick={event => { if ((event.target as HTMLElement).closest('a')) closeMore(); }}>
          <summary className={styles.link} data-active={moreActive || undefined}>
            <Menu className={styles.icon} size={20} aria-hidden />
            <span>Más</span><ChevronDown className={styles.chevron} size={15} aria-hidden />
          </summary>
          <div className={`${styles.panel} ${styles.panelMore}`}>
            <p className={styles.panelTitle}>Más secciones</p>
            <ul className={styles.moreList}>{MORE.map(({ href, label, mobileOnly }) =>
              <li key={href} className={mobileOnly ? styles.mobileOnly : undefined}>
                <Link href={href} aria-current={isActive(href) ? 'page' : undefined}>{label}</Link>
              </li>)}</ul>
          </div>
        </details>
      </li>
    </ul>
  </nav>;
}
