'use client';

import { useEffect, useState } from 'react';
import styles from './club-page.module.css';

/** Índice fijo de la página del club: marca la sección que se está leyendo. */
export function ClubNav({ items }: { items: readonly (readonly [id: string, label: string])[] }) {
  const [active, setActive] = useState('');
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      // La sección activa es la última cuyo comienzo ya ha pasado del tercio superior de la pantalla.
      const line = window.innerHeight * .35;
      setActive(items.reduce((current, [id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line ? id : current, ''));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [items]);
  return <nav className={styles.nav} aria-label="Secciones del club">
    {items.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a>)}
  </nav>;
}
