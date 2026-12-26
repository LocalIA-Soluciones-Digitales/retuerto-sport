'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { ClubMark } from './club-mark';
import { usePathname } from 'next/navigation';
import { BarChart3, CalendarDays, Ellipsis, GitCompareArrows, House, Info, Megaphone, Settings, Shirt, Trophy, Users } from 'lucide-react';

const links = [
  ['/', 'Inicio', House], ['/partidos', 'Partidos', CalendarDays], ['/equipos', 'Equipos', Users],
  ['/jugadores', 'Jugadores', Shirt], ['/estadisticas', 'Estadísticas', BarChart3],
] as const;

const secondaryLinks = [
  ['/anuncios', 'Anuncios', Megaphone], ['/clasificaciones', 'Clasificaciones', Trophy], ['/comparar', 'Comparar', GitCompareArrows],
  ['/club', 'El club', Info], ['/ajustes', 'Ajustes', Settings],
] as const;

export function Brand({ crest }: { crest: string | null }) {
  return <Link href="/" className="brand">
    <ClubMark crest={crest} />
    <span><strong>RETUERTO SPORT</strong><small>BARAKALDO · BIZKAIA</small></span>
  </Link>;
}

export function Nav() {
  const pathname = usePathname();
  const more = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const isActive = (path: string) => pathname === path || (path !== '/' && pathname.startsWith(path + '/'));

  function renderLink([path, label, Icon]: typeof links[number] | typeof secondaryLinks[number]) {
    return <Link key={path} href={path} title={label} aria-current={isActive(path) ? 'page' : undefined}
      onClick={() => { if (more.current) more.current.open = false; }}>
      <Icon size={18} aria-hidden /><span>{label}</span>
    </Link>;
  }

  return <nav className="navigation" aria-label="Navegación principal">
    {links.map(renderLink)}
    <div className="nav-secondary">{secondaryLinks.map(renderLink)}</div>
    <details ref={more} className="nav-more" onKeyDown={event => {
      if (event.key === 'Escape' && more.current?.open) {
        more.current.open = false;
        summary.current?.focus();
      }
    }}>
      <summary ref={summary} className={secondaryLinks.some(([path]) => isActive(path)) ? 'nav-more-active' : undefined}>
        <Ellipsis size={18} aria-hidden /><span>Más</span>
      </summary>
      <div className="nav-more-links">{secondaryLinks.map(renderLink)}</div>
    </details>
  </nav>;
}
