'use client';

import Link from 'next/link';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowRight, CalendarDays, ChevronDown, CircleUserRound, HandHeart, House, KeyRound, Landmark, Menu, Shirt, type LucideIcon } from 'lucide-react';
import { SERVICIOS } from '../lib/servicios';
import { ClubMark } from './club-mark';
import styles from './nav.module.css';

/** Equipos agrupados por categoría para el desplegable (los prepara el layout con los datos de la federación). */
export interface TeamGroup {
  id: string; category: string; color: string; age: string; born: string;
  teams: { id: string; name: string; sub: string; position?: number; points?: number }[];
}

interface Item { href: string; label: string; sub?: string }

const CLUB: Item[] = [
  { href: '/club#historia', label: 'Historia', sub: 'Desde 1923, el club del barrio' },
  { href: '/club#cantera', label: 'Cantera', sub: 'Formamos futbolistas' },
  { href: '/club#ibarreta', label: 'Instalaciones', sub: 'Campo de Ibarreta' },
  { href: '/club#directiva', label: 'Directiva y organigrama', sub: 'Quién es quién en el club' },
  { href: '/club#familias', label: 'Familias', sub: 'Guía de la temporada' },
  { href: '/club#contacto', label: 'Contacto', sub: 'Teléfonos, correo y horario' },
];

const SERVICES: Item[] = SERVICIOS.map(s => ({ href: `/servicios#${s.slug}`, label: s.titulo, sub: s.resumen }));

/* La gestión conserva el acceso autenticado existente; Mi club tiene también acceso visible desde Más. */
const MORE: (Item & { mobileOnly?: boolean })[] = [
  { href: '/mi-club', label: 'Mi club', sub: 'Citas, pagos y gestiones de tu familia' },
  { href: '/anuncios', label: 'Noticias', sub: 'Actualidad, comunicados y avisos' },
  { href: '/estadisticas', label: 'Estadísticas', sub: 'Equipos, jugadores y comparador' },
  { href: '/club', label: 'El club', sub: 'Historia, familias y contacto', mobileOnly: true },
  { href: '/ajustes', label: 'Ajustes y notificaciones', sub: 'Equipo favorito, avisos e instalación' },
];

export function Brand({ crest }: { crest: string | null }) {
  return <Link href="/" className="brand">
    <ClubMark crest={crest} />
    <span><strong>RETUERTO SPORT</strong><small>BARAKALDO · BIZKAIA</small></span>
  </Link>;
}

/** Pista (solo en este navegador) de que la familia ha entrado en Mi club: nombre de la familia o vacío. */
export const MI_CLUB_KEY = 'retuerto-mi-club';
const miClubEvent = 'retuerto-mi-club';
const subscribeMiClub = (callback: () => void) => {
  window.addEventListener(miClubEvent, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(miClubEvent, callback); window.removeEventListener('storage', callback); };
};
const readMiClub = () => { try { return localStorage.getItem(MI_CLUB_KEY) ?? ''; } catch { return ''; } };
/** Guarda o borra la pista de sesión y avisa a la cabecera. */
export function setMiClub(nombre: string) {
  try { if (nombre) localStorage.setItem(MI_CLUB_KEY, nombre); else localStorage.removeItem(MI_CLUB_KEY); } catch { return; }
  window.dispatchEvent(new Event(miClubEvent));
}

/**
 * Llave de acceso: lleva a la página de entrada (familias, socios y personal del club).
 * Si la familia ya ha entrado, se convierte en «Mi club» y la devuelve a su zona desde cualquier página.
 */
export function AccessKey() {
  const pathname = usePathname();
  const familia = useSyncExternalStore(subscribeMiClub, readMiClub, () => '');
  if (familia) {
    const dentro = pathname.startsWith('/mi-club');
    return <Link href="/mi-club" className={`${styles.key} ${styles.keyIn}`} aria-current={dentro ? 'page' : undefined} title={`Mi club · ${familia}`}>
      <CircleUserRound size={19} aria-hidden /><span className={styles.keyLabel}>Mi club</span><i className={styles.keyDot} aria-hidden />
    </Link>;
  }
  const dentro = pathname.startsWith('/acceso') || pathname.startsWith('/mi-club');
  return <Link href="/acceso" className={styles.key} aria-current={dentro ? 'page' : undefined} title="Mi club y gestión" aria-label="Mi club y gestión">
    <KeyRound size={19} aria-hidden /><span className={styles.keyLabel}>Mi club</span>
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

/** Megamenú de equipos: el primer equipo destacado y la cantera en escalera, de mayor a menor edad. */
function TeamsMenu({ groups, crest, pathname }: { groups: TeamGroup[]; crest: string | null; pathname: string }) {
  const first = groups[0]?.teams[0];
  const total = groups.reduce((sum, group) => sum + group.teams.length, 0);
  return <div className={styles.mega}>
    <div className={styles.megaHead}>
      <div><p className={styles.panelTitle}>Equipos · temporada en curso</p><p className={styles.megaTitle}>Del primer equipo a los benjamines</p></div>
      <Link href="/equipos" className={styles.megaAll}>Todos los equipos <span>{total}</span><ArrowRight size={15} aria-hidden /></Link>
    </div>
    <div className={styles.megaBody}>
      {first && <Link href={`/equipos/${first.id}`} className={styles.feature} aria-current={pathname === `/equipos/${first.id}` ? 'page' : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- escudo del club */}
        {crest && <img src={crest} alt="" aria-hidden className={styles.featureWatermark} />}
        <span className={styles.featureKicker}>El más mayor</span>
        {/* eslint-disable-next-line @next/next/no-img-element -- escudo del club */}
        {crest && <img src={crest} alt="" aria-hidden width={58} height={58} className={styles.featureCrest} />}
        <strong className={styles.featureName}>{first.name}</strong>
        <span className={styles.featureSub}>{first.sub}</span>
        {first.position && <span className={styles.featureStats}><b>{first.position}º</b> puesto<i aria-hidden />{first.points !== undefined && <><b>{first.points}</b> puntos</>}</span>}
        <span className={styles.featureCta}>Ver equipo <ArrowRight size={15} aria-hidden /></span>
      </Link>}
      <div className={styles.ladderWrap}>
        <p className={styles.axis} aria-hidden><span>Mayor</span><i /><span>Menor</span></p>
        <ol className={styles.ladder}>{groups.map((group, index) => <li key={group.id} className={styles.step} style={{ '--cat': group.color } as React.CSSProperties}>
          <div className={styles.stepHead}>
            <span className={styles.stepNum}>{String(index + 1).padStart(2, '0')}</span>
            <span className={styles.stepAge}>{group.age}</span>
          </div>
          <p className={styles.stepName}>{group.category}</p>
          <p className={styles.stepBorn}>{group.born}</p>
          <ul className={styles.stepTeams}>{group.teams.map(team => <li key={team.id}>
            <Link href={`/equipos/${team.id}`} aria-current={pathname === `/equipos/${team.id}` ? 'page' : undefined} title={team.sub}>
              <span className={styles.stepTeam}>{team.name}</span>
              {team.position ? <span className={styles.stepPos} title={`${team.position}º en su liga`}>{team.position}º</span> : null}
            </Link>
          </li>)}</ul>
        </li>)}</ol>
      </div>
    </div>
  </div>;
}

export function Nav({ teams, crest }: { teams: TeamGroup[]; crest: string | null }) {
  const pathname = usePathname();
  const more = useRef<HTMLDetailsElement>(null);
  const isActive = (href: string) => {
    const path = href.split('#')[0]!;
    return path === '/' ? pathname === '/' : path === '/mi-club' ? pathname === path || pathname.startsWith(path + '/') || pathname.startsWith('/mi-club-demo') || pathname.startsWith('/acceso') : pathname === path || pathname.startsWith(path + '/');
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

  const clubActive = isActive('/club');
  const moreActive = MORE.some(item => !item.mobileOnly && isActive(item.href));
  const mobileIndex = isActive('/') ? 0 : isActive('/partidos') ? 1 : isActive('/equipos') ? 2 : isActive('/servicios') ? 3 : MORE.some(item => isActive(item.href)) ? 4 : -1;

  return <nav className={styles.nav} aria-label="Navegación principal">
    <ul className={styles.list} data-mobile-active={mobileIndex} style={{ "--nav-index": Math.max(0, mobileIndex) } as React.CSSProperties}>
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
          <TeamsMenu groups={teams} crest={crest} pathname={pathname} />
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
            <ul className={styles.moreList}>{MORE.map(({ href, label, sub, mobileOnly }) =>
              <li key={href} className={mobileOnly ? styles.mobileOnly : undefined}>
                <Link href={href} aria-current={isActive(href) ? 'page' : undefined}>
                  <span className={styles.moreLabel}>{label}</span><span className={styles.moreSub}>{sub}</span>
                </Link>
              </li>)}</ul>
          </div>
        </details>
      </li>
    </ul>
  </nav>;
}
