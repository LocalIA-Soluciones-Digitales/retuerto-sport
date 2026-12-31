'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Píxeles que quedan desde lo alto del elemento hasta el final de la pantalla, menos `reserva`
 * (lo que va debajo). Así un calendario cabe entero sin bajar. null en el móvil y antes de medir.
 */
export function useAltoDisponible(ref: RefObject<HTMLElement | null>, reserva: number): number | null {
  const [alto, setAlto] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAlto(window.matchMedia('(max-width: 760px)').matches ? null
      : Math.floor(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - reserva));
    medir();
    // Lo que hay encima puede cambiar de alto (avisos, filtros en dos líneas).
    const observador = new ResizeObserver(medir);
    if (el.parentElement) for (const hermano of el.parentElement.children) if (hermano !== el) observador.observe(hermano);
    window.addEventListener('resize', medir);
    return () => { observador.disconnect(); window.removeEventListener('resize', medir); };
  }, [ref, reserva]);
  return alto;
}
