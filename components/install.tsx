'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'retuerto-install-dismissed';
const DISMISS_DAYS = 14;

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    listeners.forEach(listener => listener());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach(listener => listener());
  });
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };

type Platform = 'ios' | 'android' | 'desktop' | 'installed' | 'unknown';
function detect(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia('(display-mode: standalone)').matches || nav.standalone) return 'installed';
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

function usePlatform() {
  const platform = useSyncExternalStore(() => () => {}, detect, () => 'unknown' as Platform);
  const prompt = useSyncExternalStore(subscribe, () => deferred, () => null);
  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    listeners.forEach(listener => listener());
  }
  return { platform, canPrompt: Boolean(prompt), install };
}

function IosSteps() {
  return <ol className="install-steps">
    <li>Abre esta web en <strong>Safari</strong>.</li>
    <li>Pulsa <Share size={16} aria-label="Compartir" className="inline-icon" /> <strong>Compartir</strong> (abajo en el iPhone).</li>
    <li>Elige <SquarePlus size={16} aria-hidden className="inline-icon" /> <strong>Añadir a pantalla de inicio</strong> y confirma.</li>
  </ol>;
}

function AndroidSteps() {
  return <ol className="install-steps">
    <li>Abre esta web en <strong>Chrome</strong>.</li>
    <li>Pulsa el menú <strong>⋮</strong> (arriba a la derecha).</li>
    <li>Elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
  </ol>;
}

/** Aviso flotante para instalar la web como app (Android con botón, iPhone con instrucciones). */
export function InstallBanner({ icon }: { icon: string }) {
  const { platform, canPrompt, install } = usePlatform();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      setVisible(Date.now() - dismissed > DISMISS_DAYS * 86_400_000);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);
  const show = visible && (platform === 'ios' || canPrompt);
  if (!show) return null;
  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }
  return <aside className="install-banner" aria-label="Instalar la app">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={icon} alt="" width={44} height={44} />
    <div>
      <strong>Instala la app del Retuerto</strong>
      {platform === 'ios'
        ? <p>Pulsa <Share size={14} aria-label="Compartir" className="inline-icon" /> y luego <strong>Añadir a pantalla de inicio</strong>.</p>
        : <p>Accede con un toque desde la pantalla de inicio.</p>}
    </div>
    {canPrompt && <button type="button" className="button primary" onClick={() => install().then(dismiss)}><Download size={16} /> Instalar</button>}
    <button type="button" className="install-close" aria-label="Cerrar" onClick={dismiss}><X size={18} /></button>
  </aside>;
}

/** Pasos para este dispositivo, dentro del asistente. */
export function InstallHelp() {
  const { platform, canPrompt, install } = usePlatform();
  if (platform === 'installed') return <p>Ya la tienes instalada: ábrela desde el icono del Retuerto.</p>;
  if (canPrompt) return <button type="button" className="button primary" onClick={() => install()}><Download size={16} aria-hidden /> Instalar ahora</button>;
  if (platform === 'ios') return <IosSteps />;
  if (platform === 'android') return <AndroidSteps />;
  return <><p><strong>iPhone o iPad</strong></p><IosSteps /><p><strong>Android</strong></p><AndroidSteps /></>;
}

/** Guía completa en Ajustes. */
export function InstallGuide() {
  const { platform, canPrompt, install } = usePlatform();
  return <section className="panel install-guide">
    <h2><Download size={20} aria-hidden /> Instalar como app</h2>
    {platform === 'installed'
      ? <p>¡Ya la tienes instalada! Ábrela desde el icono del Retuerto en tu pantalla de inicio.</p>
      : <>
        <p>La web se puede guardar en el móvil como una app: icono en la pantalla de inicio, pantalla completa y acceso rápido. No ocupa casi espacio y se actualiza sola.</p>
        {canPrompt && <button type="button" className="button primary" onClick={() => install()}><Download size={16} /> Instalar ahora</button>}
        <div className="install-platforms">
          <div className={platform === 'ios' ? 'install-platform current' : 'install-platform'}><h3>iPhone / iPad</h3><IosSteps /></div>
          <div className={platform === 'android' ? 'install-platform current' : 'install-platform'}><h3>Android</h3><AndroidSteps /></div>
        </div>
      </>}
  </section>;
}
