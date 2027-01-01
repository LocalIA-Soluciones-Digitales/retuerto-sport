'use client';

import { useEffect, useRef } from 'react';
import styles from './club-page.module.css';

/**
 * Historia del club: la línea avanza con el scroll y cada año aparece cuando la línea lo alcanza.
 * Lo que ya ha salido no se vuelve a ocultar al subir. Con «reducir movimiento» se ve todo directamente (CSS).
 */
export function ClubTimeline({ items }: { items: readonly { year: string; title: string; text: string }[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const steps = [...list.children] as HTMLElement[];
    let reached = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const { top, width, height } = list.getBoundingClientRect();
      const screen = window.innerHeight;
      // En fila (escritorio) recorre media pantalla de scroll; en columna (móvil) sigue a la lectura.
      const row = steps.length > 1 && steps[0].offsetTop === steps[1].offsetTop;
      const progress = row ? (screen * 0.88 - top) / (screen * 0.5) : (screen * 0.8 - top) / height;
      reached = Math.min(1, Math.max(reached, progress));
      const marks = steps.map(step => row ? step.offsetLeft / width : step.offsetTop / height);

      list.style.setProperty('--progress', reached.toFixed(4));
      let fresh = 0;
      steps.forEach((step, index) => {
        if (step.dataset.on !== undefined || reached <= marks[index]) return;
        // Si se baja de golpe, salen uno detrás de otro y no todos a la vez.
        step.style.setProperty('--wait', `${fresh++ * 80}ms`);
        step.dataset.on = '';
      });
      if (reached === 1) stop();
    };
    const request = () => { frame ||= requestAnimationFrame(update); };
    const stop = () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
    };

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    request();
    return () => { stop(); cancelAnimationFrame(frame); };
  }, []);

  return <ol ref={ref} className={styles.timeline}>{items.map(item => <li key={item.year}>
    <b>{item.year}</b><h3>{item.title}</h3><p>{item.text}</p>
  </li>)}</ol>;
}
