'use client';

import { Children, cloneElement, isValidElement, useEffect, useRef, type ReactElement, type ReactNode } from 'react';

const SPEED = 42; // píxeles por segundo en marcha normal
const RESUME_AFTER_HOVER = 250; // ms tras quitar el ratón
const RESUME_AFTER_TOUCH = 1200; // ms tras arrastrar, tocar o usar el trackpad
const STOP_TAU = 0.18; // s: cuánto tarda en frenar (constante de tiempo)
const START_TAU = 0.18; // s: cuánto tarda en coger velocidad
const FLING_TAU = 0.6; // s: cuánto dura la inercia de un arrastre

/**
 * Franja horizontal que se mueve sola en bucle, con transform (subpíxel y en la GPU, sin tirones).
 * Frena al poner el ratón encima o enfocar un enlace y arranca suave al irse. Se puede arrastrar
 * con el ratón o el dedo (con inercia) y mover con el trackpad. Con «reducir movimiento» queda
 * quieta y se desplaza a mano como una lista normal.
 */
export function ScrollRail({ className, children }: { className?: string; children: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    const rail = ref.current;
    if (!viewport || !rail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0, last = 0, pos = 0, vel = 0, half = 1;
    let hovered = false, focused = false, visible = true, holdUntil = 0, fling = false;
    let drag: { id: number; x: number; y: number; pos: number; moved: boolean; t: number; lastX: number; v: number; type: string } | null = null;

    const wrap = () => { pos = ((pos % half) + half) % half; };
    const paint = () => { rail.style.transform = `translate3d(${-pos}px, 0, 0)`; };
    const hold = (ms: number) => { holdUntil = Math.max(holdUntil, performance.now() + ms); };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
      last = time;
      if (!('auto' in rail.dataset) || drag) return;
      const running = !hovered && !focused && visible && !document.hidden && time > holdUntil;
      const target = running ? SPEED : 0;
      // Tras un arrastre la inercia decae hacia la marcha normal; si no, se acerca suave a la meta.
      const tau = fling ? FLING_TAU : target > vel ? START_TAU : STOP_TAU;
      vel += (target - vel) * (1 - Math.exp(-dt / tau));
      if (fling && Math.abs(vel - target) < 4) fling = false;
      if (Math.abs(vel) < 0.01 && target === 0) vel = 0;
      if (vel === 0) return;
      pos += vel * dt;
      wrap();
      paint();
    };

    const onEnter = (event: PointerEvent) => { if (event.pointerType === 'mouse') hovered = true; };
    const onLeave = (event: PointerEvent) => { if (event.pointerType === 'mouse') { hovered = false; hold(RESUME_AFTER_HOVER); } };
    const onDown = (event: PointerEvent) => {
      if (!('auto' in rail.dataset) || (event.pointerType === 'mouse' && event.button !== 0)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pos, moved: false, t: performance.now(), lastX: event.clientX, v: 0, type: event.pointerType };
      vel = 0; fling = false;
    };
    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved) {
        // En táctil, si el gesto es vertical se deja hacer scroll de la página.
        if (Math.abs(event.clientY - drag.y) > Math.abs(dx) && drag.type !== 'mouse') { drag = null; return; }
        if (Math.abs(dx) < 5) return;
        drag.moved = true;
        rail.setPointerCapture(event.pointerId);
        rail.dataset.dragging = '';
      }
      const now = performance.now();
      const step = Math.max(1, now - drag.t);
      drag.v = 0.7 * drag.v + 0.3 * (-(event.clientX - drag.lastX) / step * 1000);
      drag.t = now; drag.lastX = event.clientX;
      pos = drag.pos - dx;
      wrap();
      paint();
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.moved) {
        // Tras arrastrar no se abre el enlace sobre el que se soltó.
        rail.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true });
        vel = Math.max(-2500, Math.min(2500, drag.v));
        fling = Math.abs(vel) > 60;
      }
      if (drag.type !== 'mouse') hold(RESUME_AFTER_TOUCH);
      drag = null;
      delete rail.dataset.dragging;
    };
    // Trackpad o rueda horizontal (o mayúsculas + rueda).
    const onWheel = (event: WheelEvent) => {
      if (!('auto' in rail.dataset)) return;
      const dx = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0;
      if (!dx) return;
      event.preventDefault();
      pos += dx; vel = 0; fling = false;
      wrap(); paint();
      hold(RESUME_AFTER_TOUCH);
    };
    const noNativeDrag = (event: DragEvent) => event.preventDefault();
    // Al tabular a un resultado, se lleva a la vista.
    const onFocusIn = (event: FocusEvent) => {
      focused = true;
      const item = (event.target as HTMLElement).closest('li');
      if (!item || !('auto' in rail.dataset)) return;
      const left = item.offsetLeft - pos, right = left + item.offsetWidth;
      if (left < 0 || right > viewport.clientWidth) { pos = item.offsetLeft - 16; wrap(); paint(); }
    };
    const onFocusOut = () => { focused = false; hold(RESUME_AFTER_HOVER); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });

    // Solo se mueve (y se muestra la copia) si los resultados no caben de una vez.
    const fit = () => {
      delete rail.dataset.auto;
      rail.style.transform = '';
      if (rail.scrollWidth > viewport.clientWidth + 1) {
        rail.dataset.auto = '';
        half = rail.scrollWidth / 2 || 1;
        wrap(); paint();
      } else pos = 0;
    };

    rail.addEventListener('pointerenter', onEnter);
    rail.addEventListener('pointerleave', onLeave);
    rail.addEventListener('pointerdown', onDown);
    rail.addEventListener('pointermove', onMove);
    rail.addEventListener('pointerup', onUp);
    rail.addEventListener('pointercancel', onUp);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    rail.addEventListener('dragstart', noNativeDrag);
    rail.addEventListener('focusin', onFocusIn);
    rail.addEventListener('focusout', onFocusOut);
    observer.observe(viewport);
    const resize = new ResizeObserver(fit);
    resize.observe(viewport);
    fit();
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      rail.removeEventListener('pointerenter', onEnter);
      rail.removeEventListener('pointerleave', onLeave);
      rail.removeEventListener('pointerdown', onDown);
      rail.removeEventListener('pointermove', onMove);
      rail.removeEventListener('pointerup', onUp);
      rail.removeEventListener('pointercancel', onUp);
      viewport.removeEventListener('wheel', onWheel);
      rail.removeEventListener('dragstart', noNativeDrag);
      rail.removeEventListener('focusin', onFocusIn);
      rail.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Segunda copia para que el bucle no tenga corte; oculta a lectores de pantalla y al tabulador.
  const copy = Children.map(children, (child, index) => isValidElement(child)
    ? cloneElement(child as ReactElement<Record<string, unknown>>, { key: `copia-${index}`, 'aria-hidden': true, inert: true })
    : child);

  return <div ref={viewportRef} data-rail-viewport="" style={{ minWidth: 0, overflow: 'hidden' }}>
    <ul ref={ref} className={className}>{children}{copy}</ul>
  </div>;
}
