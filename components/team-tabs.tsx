'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { setNavigationQuery, useNavigationQuery } from './navigation-query';
import styles from './team-hub.module.css';

export interface TabItem { id: string; label: string; count?: number; content: React.ReactNode }

/** Pestañas accesibles (flechas para moverse). El contenido llega ya pintado desde el servidor. */
export function TeamTabs({ tabs, initial, variant = 'line', queryKey, anchor }: { tabs: TabItem[]; initial?: string; variant?: 'line' | 'pill'; queryKey: string; anchor?: string }) {
  const selected = useNavigationQuery(queryKey);
  const active = tabs.some(tab => tab.id === selected) ? selected : initial && tabs.some(tab => tab.id === initial) ? initial : tabs[0]?.id;
  const base = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState<"forward" | "backward" | null>(null);
  const select = (id: string) => {
    if (id !== active) {
      setDirection(tabs.findIndex(tab => tab.id === id) > tabs.findIndex(tab => tab.id === active) ? 'forward' : 'backward');
      setNavigationQuery(queryKey, id);
    }
  };
  // El indicador sigue la pestaña incluso si cambia su ancho o hay desplazamiento horizontal.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const button = list.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]');
      if (!button || !button.offsetWidth) return;
      list.style.setProperty('--tab-start', `${button.offsetLeft}px`);
      list.style.setProperty('--tab-width', `${button.offsetWidth}px`);
      list.dataset.indicator = 'true';
    };
    measure();
    if (!('ResizeObserver' in window)) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    list.querySelectorAll('button').forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [active, tabs]);
  const onKey = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    select(next.id);
    document.getElementById(`${base}-${next.id}-tab`)?.focus();
  };
  return <>
    <div id={anchor} ref={listRef} role="tablist" className={variant === 'pill' ? styles.pillTabs : styles.lineTabs}>
      {tabs.map((tab, index) => <button key={tab.id} id={`${base}-${tab.id}-tab`} type="button" role="tab"
        aria-selected={tab.id === active} aria-controls={`${base}-${tab.id}`} tabIndex={tab.id === active ? 0 : -1}
        onClick={() => select(tab.id)} onKeyDown={event => onKey(event, index)}>
        {tab.label}{tab.count !== undefined && <span>{tab.count}</span>}
      </button>)}
    </div>
    {tabs.map(tab => <div key={tab.id} id={`${base}-${tab.id}`} role="tabpanel" aria-labelledby={`${base}-${tab.id}-tab`} hidden={tab.id !== active} data-enter={tab.id === active ? direction ?? undefined : undefined} className={styles.tabPanel}>
      {tab.content}
    </div>)}
  </>;
}
