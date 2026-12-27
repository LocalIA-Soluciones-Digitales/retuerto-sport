'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Lista horizontal que avanza sola mientras se baja la página: cuando la franja sale
 * por arriba de la pantalla se ha recorrido entera. Si la persona la mueve a mano,
 * deja de seguir el scroll. Con «reducir movimiento» se queda quieta.
 */
export function ScrollRail({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const rail = ref.current;
    if (!rail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let manual = false;
    const update = () => {
      frame = 0;
      const max = rail.scrollWidth - rail.clientWidth;
      if (manual || max <= 0) return;
      const end = rail.getBoundingClientRect().bottom + window.scrollY;
      const progress = Math.min(1, Math.max(0, window.scrollY / Math.max(1, end)));
      rail.scrollLeft = progress * max;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const stop = () => { manual = true; delete rail.dataset.driven; };
    rail.dataset.driven = '';
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    rail.addEventListener('pointerdown', stop, { once: true });
    rail.addEventListener('wheel', event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stop(); }, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      rail.removeEventListener('pointerdown', stop);
    };
  }, []);

  return <ul ref={ref} className={className}>{children}</ul>;
}
