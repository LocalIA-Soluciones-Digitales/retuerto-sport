'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle, Smartphone, Send } from 'lucide-react';
import ui from '../ui.module.css';
import styles from './push-demo.module.css';

function keyBytes(key: string) {
  const b64 = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')), c => c.charCodeAt(0));
}

export function PushDemo({publicMode = false, favorite = ""}: {publicMode?:boolean; favorite?:string} = {}) {
  const [kind, setKind] = useState("news");
  const [capable, setCapable] = useState<boolean | null>(null);
  const [iosInstall, setIosInstall] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [publicKey, setPublicKey] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    async function init() {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      const supported = window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      const res = await fetch('/api/push/demo', { cache: 'no-store' }).then(r => r.json()).catch(() => ({}));
      if (!alive) return;
      setIosInstall(ios && !standalone);
      setCapable(supported);
      setPublicKey(typeof res.publicKey === 'string' ? res.publicKey : '');
      if (supported) {
        setPermission(Notification.permission);
        const registration = await navigator.serviceWorker.getRegistration();
        const previous = await registration?.pushManager.getSubscription();
        if (alive) setSub(previous ?? null);
      }
    }
    void init().catch(() => { if (alive) setError('No se pudo consultar la configuración del dispositivo.'); });
    return () => { alive = false; };
  }, []);

  const enable = async () => {
    setPending(true); setError(''); setSent(false);
    try {
      // Se solicita directamente a partir del clic, necesario en iOS.
      const grant = await Notification.requestPermission();
      setPermission(grant);
      if (grant !== 'granted') { setError('No se ha concedido permiso para las notificaciones.'); return; }
      await navigator.serviceWorker.register('/sw.js');
      const registration = await navigator.serviceWorker.ready;
      await registration.update().catch(() => {});
      let subscription = await registration.pushManager.getSubscription();
      const wanted = keyBytes(publicKey);
      if (subscription && subscription.options.applicationServerKey) {
        const used = new Uint8Array(subscription.options.applicationServerKey);
        if (used.length !== wanted.length || used.some((b, i) => b !== wanted[i])) {
          await subscription.unsubscribe(); subscription = null;
        }
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
      setSub(subscription);
    } catch { setError('No pudimos activar las notificaciones. Comprueba los permisos y vuelve a intentarlo.'); }
    finally { setPending(false); }
  };
  const disable = async () => {
    setPending(true); setError(''); setSent(false);
    try { if (sub && !await sub.unsubscribe()) throw new Error('unsubscribe'); setSub(null); }
    catch { setError('No se han podido desactivar las notificaciones.'); }
    finally { setPending(false); }
  };
  const send = async () => {
    if (!sub || !code.trim()) return;
    setPending(true); setError(''); setSent(false);
    try {
      const response = await fetch('/api/push/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code.trim(), subscription: sub.toJSON(), kind: publicMode ? kind : undefined, teamId: favorite }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? 'No se ha podido enviar la prueba.'); return; }
      setSent(true); setCode('');
    } catch { setError('No se ha podido conectar con el servicio.'); }
    finally { setPending(false); }
  };

  return <section className={styles.card} aria-labelledby="push-demo-title">
    <div className={styles.head}><span className={styles.icon}><Bell size={23} aria-hidden /></span><div><h2 id="push-demo-title">Notificaciones en tu móvil</h2><p>Recibe avisos del club incluso cuando no tengas la app abierta.</p></div></div>
    {capable === null ? <p className={ui.help}>Comprobando tu dispositivo…</p> : iosInstall ? <div className={styles.info}><Smartphone size={22} aria-hidden /><div><strong>Instala la app en tu iPhone o iPad</strong><p>En Safari, pulsa Compartir y después «Añadir a pantalla de inicio». Abre la app desde su icono y vuelve a este apartado.</p></div></div> : !capable ? <p className={ui.notice}>Este navegador no admite notificaciones push. Prueba con un dispositivo compatible.</p> : !publicKey ? <p className={ui.notice}>El envío de prueba todavía no está configurado.</p> : permission === 'denied' ? <p className={ui.notice}>Has bloqueado las notificaciones. Puedes permitirlas en los ajustes de tu dispositivo o navegador.</p> : sub && permission === 'granted' ? <>
      <div className={styles.active}><CheckCircle size={19} aria-hidden /><strong>Activadas en este dispositivo</strong></div>
      {publicMode && <label className={ui.field}><span className={ui.label}>Tipo de aviso de prueba</span><select className={ui.input} value={kind} onChange={e => setKind(e.target.value)}><option value="news">Noticia general</option><option value="result">Resultado del favorito</option><option value="schedule">Horario del favorito</option></select></label>}
      <label className={ui.field}><span className={ui.label}>Código privado de prueba</span><input className={ui.input} type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} placeholder="Introduce el código" maxLength={100} disabled={pending} /></label>
      <button className={ui.btn} onClick={send} disabled={pending || !code.trim()}><Send size={17} aria-hidden />{pending ? 'Enviando…' : 'Enviar notificación de prueba'}</button>
      <button className={ui.btnSec} onClick={disable} disabled={pending}><BellOff size={17} aria-hidden />Desactivar en este dispositivo</button>
    </> : <button className={ui.btn} onClick={enable} disabled={pending}><Bell size={17} aria-hidden />{pending ? 'Activando…' : 'Activar notificaciones'}</button>}
    {error && <p className={ui.alert} role="alert">{error}</p>}
    {sent && <p className={ui.success} role="status">Envío aceptado por el servicio push. Comprueba si lo recibes en el móvil.</p>}
    <p className={styles.note}>Prueba privada: solo se envía al dispositivo desde el que la solicitas. No se guarda ninguna suscripción ni se envían avisos a familias reales.</p>
  </section>;
}
