'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';

const change = 'retuerto:navigation-query';
function subscribe(callback: () => void) {
  window.addEventListener(change, callback);
  window.addEventListener('popstate', callback);
  window.addEventListener('hashchange', callback);
  return () => {
    window.removeEventListener(change, callback);
    window.removeEventListener('popstate', callback);
    window.removeEventListener('hashchange', callback);
  };
}

/** Mantiene la selección en la URL sin regenerar las páginas estáticas. */
export function useNavigationQuery(key: string) {
  usePathname();
  return useSyncExternalStore(subscribe, () =>
    new URLSearchParams(window.location.search).get(key)
      ?? (key === 'vista' && window.location.hash === '#plantilla' ? 'plantilla' : null),
    () => null);
}

export function setNavigationQuery(key: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  if (key === 'vista' && url.hash === '#plantilla') url.hash = '';
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new Event(change));
}

/** Cambia de vista y jornada juntas sin depender de un cambio de pathname o hash. */
export function navigateWithinPage(href: string): boolean {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return false;
  window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(change));
  if (url.hash) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (window.location.href !== url.href) return;
      const target = document.getElementById(url.hash.slice(1));
      if (!target) return;
      target.scrollIntoView({ block: 'start' });
      target.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
    }));
  }
  return true;
}
