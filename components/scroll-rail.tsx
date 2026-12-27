'use client';

import { Children, cloneElement, isValidElement, useEffect, useRef, type ReactElement, type ReactNode } from 'react';

const SPEED = 38; // píxeles por segundo
const RESUME_AFTER = 2500; // ms sin tocarla antes de que vuelva a moverse sola

/**
 * Franja horizontal que se mueve sola en bucle. Se para al poner el ratón encima,
 * al tocarla o al enfocar un enlace con el teclado, y entonces se puede mover a mano
 * (arrastrando, con el trackpad o con el dedo). Con «reducir movimiento» se queda quieta.
 */
export function ScrollRail({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const rail = ref.current;
    if (!rail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, last = 0, pos = rail.scrollLeft, hovered = false, focused = false, visible = true, holdUntil = 0;
    let drag: { x: number; left: number; moved: boolean } | null = null;

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(64, time - last) : 0;
      last = time;
      if (!('auto' in rail.dataset)) return;
      const half = rail.scrollWidth / 2;
      // Si alguien la ha movido a mano, se sigue desde donde la dejó.
      if (Math.abs(rail.scrollLeft - pos) > 2) pos = rail.scrollLeft;
      if (!hovered && !focused && !drag && visible && !document.hidden && time > holdUntil) pos += SPEED * dt / 1000;
      if (pos >= half) pos -= half;
      if (pos < 0) pos += half;
      rail.scrollLeft = pos;
    };
    const hold = () => { holdUntil = performance.now() + RESUME_AFTER; };

    const onEnter = (event: PointerEvent) => { if (event.pointerType === 'mouse') hovered = true; };
    const onLeave = (event: PointerEvent) => { if (event.pointerType === 'mouse') { hovered = false; hold(); } };
    const onDown = (event: PointerEvent) => {
      hold();
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      drag = { x: event.clientX, left: rail.scrollLeft, moved: false };
    };
    const onMove = (event: PointerEvent) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) > 5 && !drag.moved) { drag.moved = true; rail.setPointerCapture(event.pointerId); rail.dataset.dragging = ''; }
      if (drag.moved) { rail.scrollLeft = drag.left - dx; pos = rail.scrollLeft; }
    };
    const onUp = () => {
      if (drag?.moved) {
        // Tras arrastrar no se abre el enlace sobre el que se soltó.
        rail.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); }, { capture: true, once: true });
      }
      drag = null; delete rail.dataset.dragging; hold();
    };
    const noNativeDrag = (event: DragEvent) => event.preventDefault();
    const onFocusIn = () => { focused = true; };
    const onFocusOut = () => { focused = false; hold(); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });

    rail.addEventListener('pointerenter', onEnter);
    rail.addEventListener('pointerleave', onLeave);
    rail.addEventListener('pointerdown', onDown);
    rail.addEventListener('pointermove', onMove);
    rail.addEventListener('pointerup', onUp);
    rail.addEventListener('pointercancel', onUp);
    rail.addEventListener('touchmove', hold, { passive: true });
    rail.addEventListener('wheel', hold, { passive: true });
    rail.addEventListener('dragstart', noNativeDrag);
    rail.addEventListener('focusin', onFocusIn);
    rail.addEventListener('focusout', onFocusOut);
    observer.observe(rail);
    // Solo se mueve (y se muestra la copia) si los resultados no caben de una vez.
    const fit = () => {
      delete rail.dataset.auto;
      if (rail.scrollWidth > rail.clientWidth + 1) rail.dataset.auto = '';
      else rail.scrollLeft = pos = 0;
    };
    fit();
    window.addEventListener('resize', fit);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', fit);
      rail.removeEventListener('pointerenter', onEnter);
      rail.removeEventListener('pointerleave', onLeave);
      rail.removeEventListener('pointerdown', onDown);
      rail.removeEventListener('pointermove', onMove);
      rail.removeEventListener('pointerup', onUp);
      rail.removeEventListener('pointercancel', onUp);
      rail.removeEventListener('touchmove', hold);
      rail.removeEventListener('wheel', hold);
      rail.removeEventListener('dragstart', noNativeDrag);
      rail.removeEventListener('focusin', onFocusIn);
      rail.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Segunda copia para que el bucle no tenga corte; oculta a lectores de pantalla y al tabulador.
  const copy = Children.map(children, (child, index) => isValidElement(child)
    ? cloneElement(child as ReactElement<Record<string, unknown>>, { key: `copia-${index}`, 'aria-hidden': true, inert: true })
    : child);

  return <ul ref={ref} className={className}>{children}{copy}</ul>;
}
