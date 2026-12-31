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
    // Dos umbrales: al encoger, la cabecera mueve la página; con uno solo temblaba si se paraba justo ahí.
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > (root.classList.contains('scrolled') ? 4 : 48));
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
    const seen = new WeakSet<Element>();
    const scan = () => {
      // Primero se leen todas las posiciones y después se modifican las clases: si se
      // alternan lectura y escritura, el navegador recalcula el layout en cada elemento.
      const fold = window.innerHeight * 0.9;
      const hidden = [...document.querySelectorAll<HTMLElement>(AUTO)].filter(element => {
        if (seen.has(element) || element.classList.contains('revealed')) return false;
        // Ya preparado por una pasada anterior (StrictMode o cambio de ruta): se vuelve a observar.
        if (element.classList.contains('reveal')) { seen.add(element); observer.observe(element); return false; }
        seen.add(element);
        // Lo que ya está a la vista al cargar no se oculta para no provocar parpadeos.
        const rect = element.getBoundingClientRect();
        return !(rect.top < fold && rect.bottom > 0);
      });
      for (const element of hidden) {
        const index = element.parentElement ? Array.prototype.indexOf.call(element.parentElement.children, element) : 0;
        element.style.setProperty('--reveal-delay', `${Math.min(index % 6, 5) * 70}ms`);
        element.classList.add('reveal');
        observer.observe(element);
      }
    };
    scan();
    // El contenido de cliente (porra, favoritos…) puede llegar después.
    const later = window.setTimeout(scan, 600);
    return () => { window.clearTimeout(later); observer.disconnect(); };
  }, [pathname]);

  // Los gráficos están en pestañas que pueden empezar ocultas; el observador
  // espera a que sean visibles, aunque el usuario abra la pestaña más tarde.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-chart-visible', 'true');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    const scan = () => document.querySelectorAll('[data-animate-chart]:not([data-chart-visible])').forEach(element => observer.observe(element));
    scan();
    const later = window.setTimeout(scan, 600);
    return () => { window.clearTimeout(later); observer.disconnect(); };
  }, [pathname]);

  return null;
}
