'use client';

import { useId, useState } from 'react';
import styles from './team-hub.module.css';

export interface TabItem { id: string; label: string; count?: number; content: React.ReactNode }

/** Pestañas accesibles (flechas para moverse). El contenido llega ya pintado desde el servidor. */
export function TeamTabs({ tabs, initial, variant = 'line' }: { tabs: TabItem[]; initial?: string; variant?: 'line' | 'pill' }) {
  const [active, setActive] = useState(initial && tabs.some(tab => tab.id === initial) ? initial : tabs[0]?.id);
  const base = useId();
  const onKey = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    setActive(next.id);
    document.getElementById(`${base}-${next.id}-tab`)?.focus();
  };
  return <>
    <div role="tablist" className={variant === 'pill' ? styles.pillTabs : styles.lineTabs}>
      {tabs.map((tab, index) => <button key={tab.id} id={`${base}-${tab.id}-tab`} type="button" role="tab"
        aria-selected={tab.id === active} aria-controls={`${base}-${tab.id}`} tabIndex={tab.id === active ? 0 : -1}
        onClick={() => setActive(tab.id)} onKeyDown={event => onKey(event, index)}>
        {tab.label}{tab.count !== undefined && <span>{tab.count}</span>}
      </button>)}
    </div>
    {tabs.map(tab => <div key={tab.id} id={`${base}-${tab.id}`} role="tabpanel" aria-labelledby={`${base}-${tab.id}-tab`} hidden={tab.id !== active} className={styles.tabPanel}>
      {tab.content}
    </div>)}
  </>;
}
