'use client';
import { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle, Star } from 'lucide-react';
import Link from 'next/link';
import { useFavorites, usePreference } from './preferences';
import { PushDemo } from './gestion/portal/push-demo';
import styles from './gestion/portal/push-demo.module.css';

const TOKEN = 'retuerto-push-token';
const CHANGE = 'retuerto-push-change';
function keyBytes(key: string) {
  const b64 = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')), c => c.charCodeAt(0));
}
function token() {
  let value = localStorage.getItem(TOKEN);
  if (!value) {
    value = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(TOKEN,value);
  }
  return value;
}
type Config = {enabled:boolean;demo:boolean;publicKey:string|null};
async function config(): Promise<Config> {
  const res = await fetch('/api/push/subscription',{cache:'no-store'});
  if (!res.ok) throw new Error('config');
  return res.json();
}
async function save(subscription: PushSubscription | null, remove = false, welcome = false) {
  const value = localStorage.getItem(TOKEN);
  if (!value) return;
  const favorite = (localStorage.getItem('retuerto-favorites') ?? '').split(',')[0];
  const res = await fetch('/api/push/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:value,subscription:subscription?.toJSON(),favorite,remove,welcome})});
  if (!res.ok) throw new Error('sync');
}
function supported() {return window.isSecureContext && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;}
/** Sincroniza el favorito existente solo tras un consentimiento explícito de registro permanente. */
export function PushSync() {
  const [favorite] = useFavorites();
  useEffect(() => {
    async function sync() {
      if (!supported() || !localStorage.getItem(TOKEN)) return;
      const registration = await navigator.serviceWorker.getRegistration();
      const sub = await registration?.pushManager.getSubscription();
      if (Notification.permission === 'granted' && sub) await save(sub);
      else {await save(null,true);localStorage.removeItem(TOKEN);}
      window.dispatchEvent(new Event(CHANGE));
    }
    void sync().catch(()=>{});
    const onFocus = () => {void sync().catch(()=>{});};
    window.addEventListener('focus',onFocus);
    window.addEventListener('online',onFocus);
    return () => {window.removeEventListener('focus',onFocus);window.removeEventListener('online',onFocus);};
  },[favorite]);
  return null;
}
export function PublicPush({compact = false}: {compact?:boolean}) {
  const [favorite] = useFavorites();
  const favoriteName = usePreference('retuerto-favorite-name','') || favorite;
  const [settings,setSettings] = useState<Config|null>(null);
  const [active,setActive] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    async function refresh() {
      const current = await config();
      setSettings(current);
      const sub = supported() ? await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null;
      const value = localStorage.getItem(TOKEN);
      if (current.enabled && sub && Notification.permission === 'granted' && value) {
        const res = await fetch('/api/push/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:value})});
        if (!res.ok) throw new Error('status');
        setActive((await res.json()).active === true);
      } else setActive(false);
    }
    void refresh().catch(()=>setError('No se pudo consultar el servicio.'));
    const onChange = () => {void refresh().catch(()=>setError('No se pudo consultar el servicio.'));};
    window.addEventListener(CHANGE,onChange);
    return ()=>window.removeEventListener(CHANGE,onChange);
  },[]);
  const activate = async () => {
    setBusy(true);setError('');
    try {
      if (!supported() || !settings?.publicKey) throw new Error('En iPhone, abre la aplicación instalada desde el icono.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('No has concedido permiso. Revisa los ajustes del dispositivo.');
      await navigator.serviceWorker.register('/sw.js');
      const registration = await navigator.serviceWorker.ready;
      await registration.update().catch(()=>{});
      const key = keyBytes(settings.publicKey);
      let sub = await registration.pushManager.getSubscription();
      if (sub?.options.applicationServerKey && (sub.options.applicationServerKey.byteLength !== key.length || new Uint8Array(sub.options.applicationServerKey).some((b,i)=>b!==key[i]))) {await sub.unsubscribe();sub=null;}
      sub ??= await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const hadToken = !!localStorage.getItem(TOKEN);
      token();
      try { await save(sub,false,true); } catch (e) { if (!hadToken) localStorage.removeItem(TOKEN); throw e; }
      setActive(true);window.dispatchEvent(new Event(CHANGE));
    } catch (e) {setError(e instanceof Error && e.message !== 'sync' ? e.message : 'No se pudo registrar el dispositivo. Inténtalo otra vez.');}
    finally {setBusy(false);}
  };
  const deactivate = async () => {
    setBusy(true);setError('');
    try {
      await save(null,true);
      localStorage.removeItem(TOKEN);
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      await sub?.unsubscribe();
      setActive(false);window.dispatchEvent(new Event(CHANGE));
    } catch {setError('No se pudo completar la baja. Inténtalo de nuevo.');}
    finally {setBusy(false);}
  };
  if (compact && active) return null;
  if (compact && (!settings || (!settings.enabled && !settings.demo))) return null;
  if (compact) return <section className={styles.card}>
    <div className={styles.head}><span className={styles.icon}><Bell size={23}/></span><div><h2>Avisos del Retuerto</h2><p>Noticias y novedades de tu equipo favorito, sin iniciar sesión.</p></div></div>
    {settings?.enabled ? <button className="button primary" onClick={activate} disabled={busy}>{busy?'Activando…':'Activar avisos'}</button> : <Link className="button primary" href="/ajustes#avisos">Probar notificaciones</Link>}
    {error && <p role="alert">{error}</p>}
  </section>;
  return <section id="avisos" className={styles.card}>
    <div className={styles.head}><span className={styles.icon}><Bell size={23}/></span><div><h2>Avisos del club</h2><p>Sin registro ni acceso a Mi Club.</p></div></div>
    <p>Noticias generales del club y cambios de horario y resultados de tu equipo favorito.</p>
    <p className={styles.note}>Al activar los avisos, guardamos tu suscripción y equipo favorito solo para enviártelos. Puedes desactivarlos cuando quieras. <Link href="/privacidad">Privacidad</Link></p>
    <div className={styles.info}><Star size={20}/><div><strong>{favoriteName || 'Sin equipo favorito'}</strong><p>{favorite ? 'Los avisos deportivos seguirán tu favorito automáticamente.' : 'Marca la estrella de un equipo para recibir sus avisos.'} <Link href="/equipos">Ver equipos</Link></p></div></div>
    {settings?.enabled ? <>
      {active ? <div className={styles.active}><CheckCircle size={19}/> Avisos activados</div> : null}
      <button className={active?'button':'button primary'} onClick={active?deactivate:activate} disabled={busy}>{active?<BellOff size={17}/>:<Bell size={17}/>} {busy?'Un momento…':active?'Desactivar avisos':'Activar avisos'}</button>
    </> : settings?.demo ? <><p className={styles.note}>El registro automático está pendiente de conectar a una base de datos del laboratorio. Puedes probar un envío privado desde aquí.</p><PushDemo publicMode favorite={favorite}/></> : settings ? <p className={styles.note}>Los avisos todavía no están disponibles.</p> : null}
    {error && <p role="alert">{error}</p>}
  </section>;
}
