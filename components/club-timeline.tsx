'use client';

import Image from 'next/image';
import { useEffect, useRef, type ReactNode } from 'react';
import styles from './club-page.module.css';

/** Parte de la línea que se dibuja mientras la sección llega a su sitio; el resto, con la página ya fija. */
const LEAD = 0.08;

/**
 * Historia del club: la línea avanza con el scroll y cada año aparece cuando la línea lo alcanza; al subir, se recoge.
 * En escritorio la sección se queda fija (CSS) hasta recorrer los años; en el móvil la línea sigue a la lectura.
 * Con «reducir movimiento» se ve todo directamente (CSS).
 */
export function ClubTimeline({ items, children }: { items: readonly { year: string; title: string; text: string }[]; children: ReactNode }) {
  const storyRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const story = storyRef.current, pin = pinRef.current, list = listRef.current;
    if (!story || !pin || !list) return;
    const steps = [...list.children] as HTMLElement[];
    let frame = 0;

    const progressNow = (row: boolean, box: DOMRect) => {
      const screen = window.innerHeight;
      // Cada año sale ya bien dentro de la pantalla, no pegado a la barra de abajo.
      if (!row) return (screen * 0.62 - box.top) / box.height;
      const travel = story.offsetHeight - pin.offsetHeight;
      if (travel < 1) return (screen * 0.88 - box.top) / (screen * 0.5); // Sin sitio para fijarla.
      const start = parseFloat(getComputedStyle(pin).top) || 0;
      const top = story.getBoundingClientRect().top - start;
      return top > 0 ? LEAD * (1 - top / (screen * 0.5)) : LEAD + (1 - LEAD) * -top / travel;
    };

    const update = () => {
      frame = 0;
      const box = list.getBoundingClientRect();
      const row = steps.length > 1 && steps[0].offsetTop === steps[1].offsetTop;
      const progress = Math.min(1, Math.max(0, progressNow(row, box)));
      // En fila la línea va de borde a borde de la pantalla: se cuenta también el margen.
      const marks = steps.map(step => row ? (box.left + step.offsetLeft) / (box.width + 2 * box.left) : step.offsetTop / box.height);

      story.style.setProperty('--progress', progress.toFixed(4));
      let fresh = 0;
      steps.forEach((step, index) => {
        const shown = step.dataset.on !== undefined;
        // Un pequeño margen al recoger evita parpadeos si se para justo en la marca.
        if (!shown && progress > marks[index]) {
          // Si se baja de golpe, salen uno detrás de otro y no todos a la vez.
          step.style.setProperty('--wait', `${fresh++ * 80}ms`);
          step.dataset.on = '';
        } else if (shown && (progress === 0 || progress < marks[index] - 0.01)) {
          step.style.removeProperty('--wait');
          delete step.dataset.on;
        }
      });
    };
    const request = () => { frame ||= requestAnimationFrame(update); };

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    request();
    return () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={storyRef} className={styles.story}>
    <div className={styles.storyPhoto} aria-hidden><div><Image src="/campo.webp" alt="" fill sizes="(max-width: 900px) 180vw, 100vw" /></div></div>
    <div ref={pinRef} className={styles.storyPin}>
      {children}
      <ol ref={listRef} className={styles.timeline}>{items.map(item => <li key={item.year}>
        <b>{item.year}</b><h3>{item.title}</h3><p>{item.text}</p>
      </li>)}</ol>
    </div>
  </div>;
}
