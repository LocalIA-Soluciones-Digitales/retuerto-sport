'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './filter-menu.module.css';

export const tint = (color?: string) => (color ? { '--cat': color } : undefined) as React.CSSProperties | undefined;

/** Texto largo en ordenador y corto en el móvil, donde los filtros van en una sola fila. */
export const Short = ({ long, short }: { long: string; short: string }) =>
  <><span className={styles.long}>{long}</span><span className={styles.short}>{short}</span></>;

/**
 * Botón con desplegable para los filtros de Partidos y para elegir equipo. Se cierra al elegir, al pulsar fuera, al salir
 * con el tabulador o con Escape. `color` lo tiñe cuando hay algo elegido.
 */
export function FilterMenu({ name, label, icon, color, className = '', children }: {
  name: string; label: React.ReactNode; icon?: React.ReactNode; color?: string; className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // Todos los botones y enlaces de la lista eligen algo: al pulsar cualquiera, se cierra.
  const closeOnChoice = (event: React.MouseEvent) => {
    if (!(event.target as Element).closest('button, a')) return;
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    // La lista se abre con lo elegido a la vista.
    const box = menu.current;
    const selected = box?.querySelector<HTMLElement>('[aria-pressed=true], [aria-current]');
    if (box && selected) box.scrollTop += selected.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return <div ref={root} className={`${styles.root} ${className}`}>
    <button ref={trigger} type="button" className={styles.trigger} data-filter={name} data-on={color ? '' : undefined} style={tint(color)}
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)}>
      {icon}<span className={styles.label}><span className="sr-only">{name}: </span>{label}</span><ChevronDown className={styles.chevron} size={16} aria-hidden />
    </button>
    {open && <div ref={menu} id={id} className={styles.menu} role="group" aria-label={name} onClick={closeOnChoice}>{children}</div>}
  </div>;
}
