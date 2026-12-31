'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, Check, ChevronDown, Share, SquarePlus, TriangleAlert, X } from 'lucide-react';
import { estadoAvisos, guardarAvisos, quitarAvisos, type EstadoAvisos } from '@/lib/avisos/acciones';
import { CLAVE_LOCAL, CLAVE_VINCULADO, compatible, datos, esIphoneSinInstalar, leerPista, suscribir, suscripcionActual } from '@/lib/avisos/navegador';
import { PREFERENCIAS_INICIALES, type Ambito, type Preferencias } from '@/lib/avisos/tipos';
import { update, useFavorites, usePreference } from './preferences';
import styles from './avisos.module.css';

export interface EquipoAviso { id: string; name: string; categoria: string; color: string }
type Interruptor = Exclude<keyof Preferencias, 'ambito' | 'equipos'>;
type Situacion = 'cargando' | 'sin-configurar' | 'iphone' | 'incompatible' | 'bloqueado' | 'inactivo' | 'activo' | 'error';

const PARTIDOS: [Interruptor, string, string][] = [
  ['horarios', 'Horarios', 'Cuando se confirma, cambia o aplaza un partido'],
  ['previa', 'Recordatorio', 'La tarde anterior al partido'],
  ['resultados', 'Resultados', 'Cuando la federación publica el marcador final'],
];
const FAMILIA: [Interruptor, string, string][] = [
  ['citas', 'Citas del fisio', 'Aceptadas, cambiadas o canceladas'],
  ['recordatorio', 'Recordatorio de cita', 'La tarde anterior'],
  ['pagos', 'Pagos', 'Cuando el club registra un pago tuyo'],
];
const FISIO: [Interruptor, string, string][] = [
  ['fisio_citas', 'Citas de tu agenda', 'Nuevas, cambiadas y canceladas'],
  ['fisio_resumen', 'Resumen de mañana', 'Cada tarde, cuántas citas tienes y a qué hora'],
];
const AMBITOS: [Ambito, string][] = [['mios', 'Mi equipo'], ['elegidos', 'Elegir equipos'], ['todos', 'Todos']];

const guardarPista = (endpoint: string, p: Preferencias, favorito: string, privado: boolean) => update(CLAVE_LOCAL, JSON.stringify({ endpoint, ambito: p.ambito, favorito, privado }));

/** Activar los avisos en este dispositivo y elegir cuáles. Cada cambio se guarda al momento. */
export function PanelAvisos({ equipos }: { equipos: EquipoAviso[] }) {
  const [favorito = ''] = useFavorites();
  const [situacion, setSituacion] = useState<Situacion>('cargando');
  const [cuenta, setCuenta] = useState<EstadoAvisos | null>(null);
  const [prefs, setPrefs] = useState<Preferencias>(PREFERENCIAS_INICIALES);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null);

  useEffect(() => {
    let vigente = true;
    (async () => {
      const puede = compatible();
      const suscripcion = puede ? await suscripcionActual().catch(() => null) : null;
      const estado = await estadoAvisos(suscripcion?.endpoint ?? null);
      if (!vigente) return;
      setCuenta(estado);
      // Se llega desde la ficha de un equipo: /ajustes?equipo=cadete-a#avisos
      const pedido = new URLSearchParams(window.location.search).get('equipo');
      const equipo = equipos.find(e => e.id === pedido)?.id;
      if (estado.preferencias) setPrefs(estado.preferencias);
      else if (equipo) setPrefs(p => ({ ...p, ambito: 'elegidos', equipos: [equipo] }));
      const activa = suscripcion && estado.preferencias && Notification.permission === 'granted';
      if (activa && (estado.familia || estado.staff)) {
        // Activado antes de entrar con la cuenta: se vincula, para que valgan los interruptores privados que se enseñan.
        await guardarAvisos(datos(suscripcion), {});
        const pista = leerPista(localStorage.getItem(CLAVE_LOCAL) ?? '');
        if (pista) update(CLAVE_LOCAL, JSON.stringify({ ...pista, privado: true }));
      }
      if (!vigente) return;
      if (window.location.hash === '#avisos') document.getElementById('avisos')?.scrollIntoView({ block: 'start' });
      setSituacion(!estado.clave ? 'sin-configurar' : esIphoneSinInstalar() ? 'iphone' : !puede ? 'incompatible'
        : Notification.permission === 'denied' ? 'bloqueado' : activa ? 'activo' : 'inactivo');
    })().catch(() => { if (vigente) setSituacion('error'); });
    return () => { vigente = false; };
  }, [equipos]);

  const conCuenta = Boolean(cuenta?.familia || cuenta?.staff);

  /** Con «Mi equipo» se manda el favorito, que solo se conoce en este dispositivo. */
  const paraEnviar = (p: Preferencias): Preferencias => p.ambito === 'mios' ? { ...p, equipos: favorito ? [favorito] : [] } : p;

  async function activar() {
    if (!cuenta?.clave) return;
    setOcupado(true); setMensaje(null);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso === 'denied') { setSituacion('bloqueado'); return; }
      if (permiso !== 'granted') { setMensaje({ error: true, texto: 'Para recibir avisos tienes que pulsar «Permitir».' }); return; }
      const suscripcion = await suscribir(cuenta.clave);
      const envio = paraEnviar(prefs);
      const r = await guardarAvisos(datos(suscripcion), envio);
      if (!r.ok) { await suscripcion.unsubscribe().catch(() => false); setMensaje({ error: true, texto: r.error ?? 'No se han podido activar.' }); return; }
      guardarPista(suscripcion.endpoint, envio, favorito, conCuenta);
      setPrefs(r.preferencias ?? envio);
      setSituacion('activo');
      setMensaje({ error: false, texto: 'Avisos activados en este dispositivo.' });
    } catch {
      setMensaje({ error: true, texto: 'El navegador no ha podido activar los avisos. Inténtalo de nuevo.' });
    } finally { setOcupado(false); }
  }

  async function cambiar(cambio: Partial<Preferencias>) {
    const antes = prefs;
    const nuevas = { ...prefs, ...cambio };
    setPrefs(nuevas);
    if (situacion !== 'activo') return;
    setOcupado(true); setMensaje(null);
    try {
      const suscripcion = await suscripcionActual();
      if (!suscripcion) { setSituacion('inactivo'); return; }
      const envio = paraEnviar(nuevas);
      const r = await guardarAvisos(datos(suscripcion), envio);
      if (!r.ok) throw new Error(r.error);
      guardarPista(suscripcion.endpoint, envio, favorito, conCuenta);
      setMensaje({ error: false, texto: 'Guardado.' });
    } catch (e) {
      setPrefs(antes);
      setMensaje({ error: true, texto: (e as Error).message || 'No se ha podido guardar el cambio.' });
    } finally { setOcupado(false); }
  }

  async function desactivar() {
    setOcupado(true); setMensaje(null);
    try {
      const suscripcion = await suscripcionActual();
      if (suscripcion) {
        // Primero en el navegador: aunque falle el servidor, no llegará nada más.
        await suscripcion.unsubscribe();
        await quitarAvisos(suscripcion.endpoint);
      }
      update(CLAVE_LOCAL, '');
      setSituacion('inactivo');
      setMensaje({ error: false, texto: 'Avisos desactivados en este dispositivo.' });
    } catch {
      setMensaje({ error: true, texto: 'No se han podido desactivar. Inténtalo de nuevo.' });
    } finally { setOcupado(false); }
  }

  const fila = ([clave, titulo, detalle]: [Interruptor, string, string]) => <label key={clave} className={styles.fila}>
    <span><strong>{titulo}</strong><small>{detalle}</small></span>
    <input type="checkbox" role="switch" checked={prefs[clave]} disabled={ocupado} onChange={e => cambiar({ [clave]: e.target.checked })} />
  </label>;

  const nombreFavorito = equipos.find(e => e.id === favorito)?.name;
  const activo = situacion === 'activo';
  const elegible = activo || situacion === 'inactivo';

  return <section className={styles.panel} id="avisos" aria-labelledby="avisos-titulo" aria-busy={ocupado || situacion === 'cargando'}>
    <header className={styles.cabecera}>
      <span className={styles.icono} data-activo={activo || undefined}>{activo ? <BellRing size={22} aria-hidden /> : <Bell size={22} aria-hidden />}</span>
      <div><h2 id="avisos-titulo">Avisos en este dispositivo</h2>
        <p>{activo ? 'Activados. Elige qué quieres recibir.' : 'Recibe una notificación en el móvil aunque no tengas la web abierta.'}</p></div>
      {activo && <button type="button" className={styles.secundario} disabled={ocupado} onClick={desactivar}><BellOff size={16} aria-hidden />Desactivar</button>}
    </header>

    {situacion === 'cargando' && <p className={styles.nota}>Comprobando este dispositivo…</p>}
    {situacion === 'sin-configurar' && <p className={styles.nota}>Los avisos todavía no están disponibles. Estarán listos pronto.</p>}
    {situacion === 'error' && <p className={styles.error} role="alert"><TriangleAlert size={17} aria-hidden />No se ha podido comprobar el estado. Recarga la página.</p>}
    {situacion === 'incompatible' && <p className={styles.nota}>Este navegador no admite avisos. Prueba con Chrome, Edge, Firefox o Safari actualizados.</p>}
    {situacion === 'bloqueado' && <p className={styles.error} role="alert"><TriangleAlert size={17} aria-hidden />Los avisos de esta web están bloqueados. Permítelos en los ajustes de notificaciones del navegador o del móvil y vuelve a entrar.</p>}
    {situacion === 'iphone' && <div className={styles.nota}>
      <p>En iPhone y iPad los avisos solo funcionan con la app instalada (iOS 16.4 o posterior):</p>
      <ol>
        <li>Abre esta web en Safari y pulsa <Share size={15} aria-hidden /> <strong>Compartir</strong>.</li>
        <li>Elige <SquarePlus size={15} aria-hidden /> <strong>Añadir a pantalla de inicio</strong>.</li>
        <li>Abre el Retuerto desde el icono nuevo y vuelve a esta página.</li>
      </ol>
    </div>}

    {elegible && <>
      <fieldset className={styles.grupo}>
        <legend>Partidos</legend>
        {PARTIDOS.map(fila)}
        <div className={styles.ambito} role="radiogroup" aria-label="De qué equipos">
          {AMBITOS.map(([valor, texto]) => <label key={valor} data-marcado={prefs.ambito === valor || undefined}>
            <input type="radio" name="avisos-ambito" value={valor} checked={prefs.ambito === valor} disabled={ocupado} onChange={() => cambiar({ ambito: valor })} />{texto}
          </label>)}
        </div>
        {prefs.ambito === 'mios' && <p className={styles.detalle}>
          {cuenta?.familia ? <>Los equipos de tus hijos{nombreFavorito ? <> y tu favorito, <strong>{nombreFavorito}</strong></> : null}.</>
            : nombreFavorito ? <>Tu equipo favorito: <strong>{nombreFavorito}</strong>.</>
              : cuenta?.staff ? 'Los equipos que llevas y tu favorito, si lo marcas.'
                : <>Todavía no tienes equipo favorito. Márcalo con la estrella en <Link href="/equipos">Equipos</Link> o usa «Elegir equipos».</>}
        </p>}
        {prefs.ambito === 'todos' && <p className={styles.detalle}>Si hay varios a la vez, llegan juntos en un solo aviso.</p>}
        {prefs.ambito === 'elegidos' && <ElegirEquipos equipos={equipos} elegidos={prefs.equipos} ocupado={ocupado} onCambio={lista => cambiar({ equipos: lista })} />}
      </fieldset>

      {cuenta?.familia && <fieldset className={styles.grupo}><legend>Mi familia</legend>{FAMILIA.map(fila)}</fieldset>}
      {cuenta?.fisio && <fieldset className={styles.grupo}><legend>Fisioterapia</legend>{FISIO.map(fila)}</fieldset>}
      {(cuenta?.familia || cuenta?.staff) && <fieldset className={styles.grupo}><legend>Club</legend>{fila(['anuncios', 'Anuncios del club', 'Lo que se publica en el tablón para ti'])}</fieldset>}
      {cuenta && !cuenta.familia && !cuenta.staff && <p className={styles.detalle}>Las familias pueden recibir también avisos de citas y pagos: <Link href="/acceso?next=/mi-club/notificaciones">entra en Mi club</Link>.</p>}

      {!activo && <button type="button" className={styles.principal} disabled={ocupado} onClick={activar}><Bell size={18} aria-hidden />{ocupado ? 'Activando…' : 'Activar avisos'}</button>}
    </>}
    <p className={mensaje?.error ? styles.error : styles.exito} role="status">{mensaje?.texto}</p>
  </section>;
}

/** Desplegable con los equipos por categoría, cada una con su color, y los elegidos siempre a la vista. */
function ElegirEquipos({ equipos, elegidos, ocupado, onCambio }: { equipos: EquipoAviso[]; elegidos: string[]; ocupado: boolean; onCambio: (ids: string[]) => void }) {
  const [abierto, setAbierto] = useState(!elegidos.length);
  const marcados = equipos.filter(e => elegidos.includes(e.id));
  const categorias = [...new Set(equipos.map(e => e.categoria))].map(nombre => ({ nombre, lista: equipos.filter(e => e.categoria === nombre) }));
  const alternar = (ids: string[], poner: boolean) => onCambio(poner ? [...new Set([...elegidos, ...ids])] : elegidos.filter(x => !ids.includes(x)));
  return <div className={styles.elegir}>
    <button type="button" className={styles.desplegable} aria-expanded={abierto} aria-controls="avisos-equipos" onClick={() => setAbierto(a => !a)}>
      <span>{marcados.length === 0 ? 'Elige equipos' : marcados.length === 1 ? '1 equipo elegido' : `${marcados.length} equipos elegidos`}</span><ChevronDown size={19} aria-hidden />
    </button>
    {marcados.length > 0 && <ul className={styles.elegidos} aria-label="Equipos elegidos">{marcados.map(e => <li key={e.id} style={{ '--cat': e.color } as React.CSSProperties}>
      {e.name}<button type="button" disabled={ocupado} aria-label={`Quitar ${e.name}`} onClick={() => alternar([e.id], false)}><X size={15} aria-hidden /></button></li>)}</ul>}
    {abierto && <div className={styles.categorias} id="avisos-equipos">{categorias.map(({ nombre, lista }) => {
      const todos = lista.every(e => elegidos.includes(e.id));
      return <div key={nombre} className={styles.categoria} role="group" aria-label={nombre} style={{ '--cat': lista[0]!.color } as React.CSSProperties}>
        <div className={styles.categoriaCab}><strong>{nombre}</strong>
          {lista.length > 1 && <button type="button" disabled={ocupado} aria-label={`${todos ? 'Quitar' : 'Elegir'} todos: ${nombre}`} onClick={() => alternar(lista.map(e => e.id), !todos)}>{todos ? 'Quitar todos' : 'Todos'}</button>}</div>
        {lista.map(e => {
          const marcado = elegidos.includes(e.id);
          return <label key={e.id} data-marcado={marcado || undefined}><input type="checkbox" checked={marcado} disabled={ocupado} onChange={() => alternar([e.id], !marcado)} />
            <span>{e.name}</span><i aria-hidden>{marcado && <Check size={14} />}</i></label>;
        })}
      </div>;
    })}</div>}
    {!marcados.length && <p className={styles.detalle}>Elige al menos un equipo para recibir avisos de partidos.</p>}
  </div>;
}

/** Campo oculto de los botones de salir: deja este dispositivo sin avisos privados. */
export function CampoAvisosSalir() {
  const pista = leerPista(usePreference(CLAVE_LOCAL, ''));
  const campo = useRef<HTMLInputElement>(null);
  const endpoint = pista?.endpoint;
  useEffect(() => {
    const formulario = campo.current?.form;
    const olvidar = () => sessionStorage.removeItem(CLAVE_VINCULADO);
    formulario?.addEventListener('submit', olvidar);
    return () => formulario?.removeEventListener('submit', olvidar);
  }, [endpoint]);
  return endpoint ? <input ref={campo} type="hidden" name="avisos" value={endpoint} /> : null;
}

/** En las zonas privadas: al volver a entrar con la cuenta, recupera los avisos que se quitaron al salir. */
export function VincularAvisos() {
  const pista = leerPista(usePreference(CLAVE_LOCAL, ''));
  const privado = pista?.privado === true;
  useEffect(() => {
    if (!privado || !compatible() || Notification.permission !== 'granted' || sessionStorage.getItem(CLAVE_VINCULADO)) return;
    (async () => {
      const suscripcion = await suscripcionActual();
      if (suscripcion && (await guardarAvisos(datos(suscripcion), {})).ok) sessionStorage.setItem(CLAVE_VINCULADO, '1');
    })().catch(error => console.error('Avisos:', error));
  }, [privado]);
  return null;
}

/** Mantiene los avisos al día: si el navegador renueva la suscripción o cambia el equipo favorito. */
export function VigiaAvisos() {
  const pista = leerPista(usePreference(CLAVE_LOCAL, ''));
  const [favorito = ''] = useFavorites();
  const endpoint = pista?.endpoint;
  const cambiaFavorito = pista?.ambito === 'mios' && pista.favorito !== favorito;
  useEffect(() => {
    if (!endpoint || !compatible() || Notification.permission !== 'granted') return;
    (async () => {
      let actual = await suscripcionActual();
      if (!actual) {
        const { clave } = await estadoAvisos(null);
        if (!clave) return;
        actual = await suscribir(clave);
      }
      if (actual.endpoint === endpoint && !cambiaFavorito) return;
      const r = await guardarAvisos(datos(actual), cambiaFavorito ? { equipos: favorito ? [favorito] : [] } : {}, endpoint);
      const vieja = leerPista(localStorage.getItem(CLAVE_LOCAL) ?? '');
      if (r.ok && vieja) update(CLAVE_LOCAL, JSON.stringify({ ...vieja, endpoint: actual.endpoint, favorito }));
    })().catch(error => console.error('Avisos:', error));
  }, [endpoint, cambiaFavorito, favorito]);
  return null;
}
