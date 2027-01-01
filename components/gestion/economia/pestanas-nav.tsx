'use client';

import { useEffect, useRef } from 'react';
import ui from '../ui.module.css';

/** Carril de las pestañas: en el móvil se desliza, así que deja a la vista la que está abierta. */
export function CarrilPestanas({ actual, children }: { actual: string; children: React.ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const carril = nav.current, activa = carril?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!carril || !activa) return;
    const a = activa.getBoundingClientRect(), c = carril.getBoundingClientRect();
    carril.scrollLeft += a.left - c.left - (c.width - a.width) / 2;
  }, [actual]);
  return <nav ref={nav} className={ui.tabs} aria-label="Apartados">{children}</nav>;
}
