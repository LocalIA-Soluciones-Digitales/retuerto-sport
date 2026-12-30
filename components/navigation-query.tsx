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
