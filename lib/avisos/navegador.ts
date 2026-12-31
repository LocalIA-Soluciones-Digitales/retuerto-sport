// Suscripción de este navegador a los avisos (solo cliente).
import type { Ambito, Suscripcion } from './tipos';

/** Pista local: qué suscripción se guardó, para detectar si el navegador la renueva. */
export const CLAVE_LOCAL = 'retuerto-avisos';
/** `privado`: se activó con la cuenta del club, así que al volver a entrar se recuperan sus avisos. */
export interface PistaLocal { endpoint: string; ambito: Ambito; favorito: string; privado?: boolean }
/** Marca de sesión del navegador: ya se ha vinculado el dispositivo a la cuenta. */
export const CLAVE_VINCULADO = 'retuerto-avisos-vinculado';

export const leerPista = (texto: string): PistaLocal | null => {
  try { const p = JSON.parse(texto) as PistaLocal; return typeof p?.endpoint === 'string' ? p : null; } catch { return null; }
};

export const compatible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function esIphoneSinInstalar() {
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios && !nav.standalone && !window.matchMedia('(display-mode: standalone)').matches;
}

const aBase64Url = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const aBytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export const datos = (s: PushSubscription): Suscripcion => ({ endpoint: s.endpoint, p256dh: aBase64Url(s.getKey('p256dh')), auth: aBase64Url(s.getKey('auth')) });

export async function suscripcionActual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration('/');
  return (await registro?.pushManager.getSubscription()) ?? null;
}

/** Suscribe el navegador; si ya lo estaba con otra clave del club, la cambia. */
export async function suscribir(clave: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register('/sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  const actual = await pushManager.getSubscription();
  if (actual) {
    if (aBase64Url(actual.options.applicationServerKey) === clave) return actual;
    await actual.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) });
}
