'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Elementos que aparecen con un fundido al entrar en pantalla, además de los marcados con data-reveal. */
const AUTO = [
  '[data-reveal]', '.main > .block', '.page-intro', '.band-inner > :not(.band-head)',
  '.match-card', '.news-card', '.cromo', '.fact', '.stat-tiles > div', '.player-card', '.leader-card',
  '.team-tile', '.agenda-day', '.numbers-grid > div', '.table-wrap', '.panel',
].join(',');

/**
 * Dinamización al hacer scroll: fundido y desplazamiento de las secciones al aparecer,
 * con un pequeño escalonado entre hermanos, y cabecera compacta al bajar.
 * Sin JavaScript o con «reducir movimiento» todo se ve directamente.
 */
export function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const scan = () => {
      document.querySelectorAll<HTMLElement>(AUTO).forEach(element => {
        if (element.classList.contains('revealed')) return;
        // Ya preparado por una pasada anterior (StrictMode o cambio de ruta): se vuelve a observar.
        if (element.classList.contains('reveal')) { observer.observe(element); return; }
        // Lo que ya está a la vista al cargar no se oculta para no provocar parpadeos.
        const rect = element.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.9 && rect.bottom > 0) return;
        const index = element.parentElement ? [...element.parentElement.children].indexOf(element) : 0;
        element.style.setProperty('--reveal-delay', `${Math.min(index % 6, 5) * 70}ms`);
        element.classList.add('reveal');
        observer.observe(element);
      });
    };
    scan();
    // El contenido de cliente (porra, favoritos…) puede llegar después.
    const later = window.setTimeout(scan, 600);
    return () => { window.clearTimeout(later); observer.disconnect(); };
  }, [pathname]);

  return null;
}
