'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { Check, CheckCheck, ClipboardCheck, Clock, Dumbbell, FileCheck, HeartPulse, MapPin, Plus, Shirt, Timer, X, type LucideIcon } from 'lucide-react';
import { FilterMenu } from '@/components/filter-menu';
import { accion, guardarRecurso, listarRecurso } from '@/lib/gestion/acciones';
import { aIso, aMinutos, enMadrid, etiquetaLarga, hhmm } from '@/lib/gestion/calendario';
import { CATEGORIAS, categoriaDe, tinte, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, hora } from '@/lib/gestion/formato';
import jg from '../club/jugadores.module.css';
import pn from '../economia/panel.module.css';
import k from '../kit.module.css';
import { conColor, Desplegable } from '../listas';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import { Bloque, Botones, Tarjeta, Ventana } from '../ventana';
import styles from './asistencia.module.css';
import vistas from './vistas.module.css';

type Marca = 'presente' | 'falta' | 'justificada' | 'lesion' | 'tarde';
type Marcas = Record<string, Marca>;
type Orden = 'apellidos' | 'menos' | 'mas';
interface Entrenamiento { id: string; equipo_id: string; inicio: string; minutos: number; espacio_id: string | null; notas: string | null }
interface Fila { jugador_id: string; nombre: string; estado_medico: string; sesiones: number; presentes: number; faltas: number }
/** Lo cargado de un equipo. Un entrenamiento que no está en `marcas` es antiguo y se pide al abrirlo. */
interface Datos { equipo: string; sesiones: Entrenamiento[]; filas: Fila[]; marcas: Record<string, Marcas> }

const MARCAS: { id: Marca; largo: string; corto: string; color: string; Icono: LucideIcon }[] = [
  { id: 'presente', largo: 'Presente', corto: 'Sí', color: '#0f7b52', Icono: Check },
  { id: 'tarde', largo: 'Tarde', corto: 'Tarde', color: '#b35c00', Icono: Clock },
  { id: 'falta', largo: 'Falta', corto: 'Falta', color: '#b4232a', Icono: X },
  { id: 'justificada', largo: 'Falta justificada', corto: 'Just.', color: '#1f6feb', Icono: FileCheck },
  { id: 'lesion', largo: 'Lesionado', corto: 'Lesión', color: '#8a4baf', Icono: HeartPulse },
];
const MARCA = Object.fromEntries(MARCAS.map(m => [m.id, m])) as Record<Marca, (typeof MARCAS)[number]>;
const MEDICO: Record<string, [string, string] | undefined> = { recuperacion: ['En recuperación', ui.aviso!], lesionado: ['Lesionado', ui.error!] };

/** Entrenamientos que se cargan con sus marcas (cabe de sobra en el límite de 1.000 filas por consulta). */
const RECIENTES = 30;
/** Entrenamientos que se ven en la evolución y en la fila de cada jugador. */
const ULTIMOS = 10;
/** Menos asistencia que esta, con tres sesiones o más, es para hablarlo. */
const MINIMO = 60;

const parte = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('es-ES', { ...o, timeZone: 'UTC' }); return (dia: string) => f.format(new Date(`${dia}T12:00:00Z`)).replace('.', ''); };
const semana = parte({ weekday: 'short' }), mes = parte({ month: 'short' });
const numero = (dia: string) => Number(dia.slice(8));
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const tono = (pct: number) => pct >= 80 ? '#0f7b52' : pct >= MINIMO ? '#b35c00' : '#b4232a';
const porcentaje = (n: number, total: number) => total ? Math.round((n / total) * 100) : null;
const vino = (m: Marca) => m === 'presente' || m === 'tarde';
/** Porcentaje de un entrenamiento; null si no se ha pasado lista. */
const pctDe = (marcas: Marcas | undefined) => { const l = Object.values(marcas ?? {}); return porcentaje(l.filter(vino).length, l.length); };

export function Asistencia({ equipos, espacios }: { equipos: EquipoPanel[]; espacios: Opcion[] }) {
  const [equipo, setEquipo] = useState(equipos[0]?.id ?? '');
  const [cargado, setCargado] = useState<Datos | null>(null);
  const [sel, setSel] = useState('');
  const [borrador, setBorrador] = useState<Marcas>({});
  const [orden, setOrden] = useState<Orden>('apellidos');
  const [nueva, setNueva] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [cargando, empezar] = useTransition();
  const [guardando, empezarGuardar] = useTransition();
  const pedido = useRef('');
  const tira = useRef<HTMLDivElement>(null);

  const cargarEquipo = useCallback((id: string, elegir?: string) => {
    pedido.current = id;
    empezar(async () => {
      const [ents, res] = await Promise.all([
        listarRecurso<Entrenamiento>('entrenamientos', { equipo_id: id }),
        accion<Fila[]>('retuerto_asistencia_resumen', { p_equipo_id: id }),
      ]);
      const sesiones = (ents.data ?? []).sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
      const ids = sesiones.slice(0, RECIENTES).map(s => s.id);
      const hechas = ids.length ? await listarRecurso<{ entrenamiento_id: string; jugador_id: string; estado: Marca }>('asistencia', { entrenamiento_id__in: ids }) : null;
      // Si entretanto se ha elegido otro equipo, esta respuesta ya no vale.
      if (pedido.current !== id) return;
      const error = ents.error ?? res.error ?? hechas?.error;
      if (error) setAviso({ tipo: 'error', texto: error });
      const marcas: Record<string, Marcas> = hechas?.ok ? Object.fromEntries(ids.map(x => [x, {}])) : {};
      for (const a of hechas?.data ?? []) (marcas[a.entrenamiento_id] ??= {})[a.jugador_id] = a.estado;
      const hoy = diaMadrid();
      setCargado({ equipo: id, sesiones, filas: res.data ?? [], marcas });
      setBorrador({});
      setSel(elegir ?? (sesiones.find(s => enMadrid(s.inicio).dia <= hoy) ?? sesiones.at(-1))?.id ?? '');
    });
  }, []);

  useEffect(() => { if (equipo) cargarEquipo(equipo); }, [equipo, cargarEquipo]);
  // La sesión elegida, siempre a la vista en la tira.
  useEffect(() => {
    const caja = tira.current, b = caja?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!caja || !b) return;
    const a = caja.getBoundingClientRect(), c = b.getBoundingClientRect();
    if (c.left < a.left || c.right > a.right) caja.scrollLeft += c.left - a.left - 40;
  }, [sel, cargado?.equipo]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  const sucio = Object.keys(borrador).length > 0;
  // Mientras carga no se marca: al llegar los datos se cambiaría de entrenamiento y se perdería lo marcado.
  const ocupado = cargando || guardando;
  useEffect(() => {
    if (!sucio) return;
    const salir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', salir);
    return () => window.removeEventListener('beforeunload', salir);
  }, [sucio]);

  if (!equipos.length) return <p className={ui.empty}>No tienes equipos asignados. Pide a coordinación que te añada al cuerpo técnico de tu equipo.</p>;

  const elegido = equipos.find(e => e.id === equipo), color = categoriaDe(elegido?.categoria).color;
  const datos = cargado?.equipo === equipo ? cargado : null;
  const sesiones = datos?.sesiones ?? [], filas = datos?.filas ?? [];
  const hoy = diaMadrid();
  const diaDe = (s: Entrenamiento) => enMadrid(s.inicio).dia;
  const actual = sesiones.find(s => s.id === sel);
  const guardadas = datos?.marcas[sel];
  const marcas: Marcas = { ...guardadas, ...borrador };
  const marcados = filas.filter(f => marcas[f.jugador_id]).length;
  const cuenta = (m: Marca) => filas.filter(f => marcas[f.jugador_id] === m).length;

  const pasados = sesiones.filter(s => diaDe(s) <= hoy);
  const sinLista = pasados.filter(s => { const m = datos?.marcas[s.id]; return diaDe(s) < hoy && m && !Object.keys(m).length; });
  const conLista = pasados.filter(s => pctDe(datos?.marcas[s.id]) !== null);
  const ultimos = conLista.slice(0, ULTIMOS).reverse();
  const media = porcentaje(filas.reduce((n, f) => n + f.presentes, 0), filas.reduce((n, f) => n + f.sesiones, 0));
  const pctJugador = (f: Fila) => porcentaje(f.presentes, f.sesiones);
  const vigilar = filas.filter(f => f.sesiones >= 3 && pctJugador(f)! < MINIMO);
  const noAptos = filas.filter(f => MEDICO[f.estado_medico]);
  const ordenadas = orden === 'apellidos' ? filas
    : [...filas].sort((a, b) => ((pctJugador(a) ?? 101) - (pctJugador(b) ?? 101)) * (orden === 'menos' ? 1 : -1));
  const espacio = (id: string | null) => espacios.find(e => e.id === id)?.label;

  const cambiar = (fn: () => void) => { if (sucio && !confirm('Hay cambios sin guardar. ¿Descartarlos?')) return; setBorrador({}); fn(); };
  const elegirEquipo = (id: string) => { if (id !== equipo) cambiar(() => { setSel(''); setEquipo(id); }); };
  const elegirSesion = (id: string) => { if (id !== sel) cambiar(() => {
    setSel(id);
    if (!datos || datos.marcas[id]) return;
    empezar(async () => {
      const r = await listarRecurso<{ jugador_id: string; estado: Marca }>('asistencia', { entrenamiento_id: id });
      if (!r.ok) return setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido cargar la lista.' });
      const suyas = Object.fromEntries((r.data ?? []).map(a => [a.jugador_id, a.estado]));
      setCargado(d => d?.equipo === datos.equipo ? { ...d, marcas: { ...d.marcas, [id]: suyas } } : d);
    });
  }); };
  const marcar = (jugador: string, m: Marca) => setBorrador(prev => {
    const resto = { ...prev };
    delete resto[jugador];
    return guardadas?.[jugador] === m ? resto : { ...resto, [jugador]: m };
  });
  const restoPresentes = () => setBorrador(prev => ({
    ...Object.fromEntries(filas.filter(f => !marcas[f.jugador_id]).map(f => [f.jugador_id, f.estado_medico === 'lesionado' ? 'lesion' : 'presente'] as const)), ...prev,
  }));
  const guardar = () => empezarGuardar(async () => {
    const enviado = borrador, id = sel, deEquipo = equipo;
    const r = await accion<number>('retuerto_asistencia_marcar', { p_entrenamiento_id: id, p_marcas: enviado });
    if (!r.ok) return setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido guardar.' });
    const res = await accion<Fila[]>('retuerto_asistencia_resumen', { p_equipo_id: deEquipo });
    setCargado(d => d?.equipo === deEquipo ? { ...d, filas: res.data ?? d.filas, marcas: { ...d.marcas, [id]: { ...d.marcas[id], ...enviado } } } : d);
    setBorrador({});
    setAviso({ tipo: 'ok', texto: 'Asistencia guardada.' });
  });

  return <div className={styles.vista} style={tinte(color)}>
    <div className={styles.barra}>
      <FilterMenu name="Equipo" className={`${jg.menu} ${styles.menu}`} label={elegido?.nombre ?? 'Elige equipo'} color={color} icon={<Shirt size={17} aria-hidden />}>
        {CATEGORIAS.map(c => ({ c, es: equipos.filter(e => categoriaDe(e.categoria).id === c.id) })).filter(g => g.es.length).map(({ c, es }) => <div key={c.id} style={tinte(c.color)}>
          <p className={jg.categoria}>{c.nombre}</p>
          {es.map(e => <button key={e.id} type="button" className={jg.opcion} aria-pressed={equipo === e.id} onClick={() => elegirEquipo(e.id)}>
            <span>{e.nombre}</span>{equipo === e.id && <Check size={16} aria-hidden />}</button>)}
        </div>)}
      </FilterMenu>
      {cargando && <span className={vistas.cargando} role="status" aria-label="Cargando" />}
      <button type="button" className={ui.btn} disabled={!datos || ocupado} onClick={() => cambiar(() => setNueva(true))}><Plus size={17} aria-hidden />Nuevo entrenamiento</button>
    </div>

    {!datos ? <div className={styles.esqueleto} aria-hidden><i /><i /><i /></div> : <>
      <div className={pn.panel}><div className={`${pn.kpis} ${styles.kpis}`}>
        <div className={pn.kpi} data-tono="destacado"><span className={pn.kpiLabel}>Asistencia media</span><span className={pn.kpiValor}>{media === null ? '—' : `${media} %`}</span>
          <span className={pn.kpiSub}>{media === null ? 'Se calcula al pasar la primera lista' : 'de toda la temporada'}</span>
          {media !== null && <span className={pn.pista}><i style={{ width: `${media}%`, background: '#4fc26e' }} /></span>}</div>
        <div className={pn.kpi}><span className={pn.kpiLabel}>Entrenamientos</span><span className={pn.kpiValor}>{pasados.length}</span>
          <span className={pn.kpiSub}>{sinLista.length ? <><b>{sinLista.length}</b> sin pasar lista</> : pasados.length ? 'Todas las listas pasadas' : 'Ninguno todavía'}</span></div>
        <div className={pn.kpi}><span className={pn.kpiLabel}>Plantilla</span><span className={pn.kpiValor}>{filas.length}</span>
          <span className={pn.kpiSub}>{noAptos.length ? <><b>{noAptos.length}</b> {noAptos.length === 1 ? 'lesionado o en recuperación' : 'lesionados o en recuperación'}</> : 'Todos disponibles'}</span></div>
        <div className={pn.kpi} data-tono={vigilar.length ? 'critico' : undefined}><span className={pn.kpiLabel}>Asistencia baja</span><span className={pn.kpiValor}>{vigilar.length}</span>
          <span className={pn.kpiSub}>por debajo del {MINIMO} %</span></div>
      </div></div>

      {!filas.length ? <div className={k.vacio}><Shirt size={30} aria-hidden /><strong>Este equipo no tiene jugadores activos</strong><p>Cuando tenga plantilla podrás pasar lista aquí.</p></div>
        : !sesiones.length ? <div className={k.vacio}><ClipboardCheck size={34} aria-hidden /><strong>Aún no hay entrenamientos</strong>
          <p>Crea el primero y pasa lista a {filas.length === 1 ? 'su único jugador' : `los ${filas.length} de la plantilla`} con un toque por persona.</p>
          <button type="button" className={ui.btn} onClick={() => setNueva(true)}><Plus size={17} aria-hidden />Crear el primer entrenamiento</button></div>
        : <>
          <div className={styles.sesiones} ref={tira} role="group" aria-label="Entrenamiento">
            {sesiones.map(s => {
              const d = diaDe(s), m = datos.marcas[s.id], pct = pctDe(m);
              const estado = pct !== null ? `${pct} %` : d > hoy ? 'Próximo' : d === hoy ? 'Hoy' : m ? 'Sin lista' : 'Ver lista';
              return <button key={s.id} type="button" aria-pressed={s.id === sel} disabled={ocupado} onClick={() => elegirSesion(s.id)}
                aria-label={`${etiquetaLarga(d)}, ${hora(s.inicio)}: ${pct !== null ? `${pct} % de asistencia` : estado}`}>
                <small>{semana(d)}</small><strong>{numero(d)}</strong><small>{mes(d)}</small>
                <em data-falta={estado === 'Sin lista' || undefined} style={pct !== null ? { color: tono(pct) } : undefined}>{estado}</em>
                <span className={styles.nivel}>{pct !== null && <i style={{ width: `${pct}%`, background: tono(pct) }} />}</span>
              </button>;
            })}
          </div>

          <div className={styles.columnas}>
            {actual && <section className={styles.tarjeta} aria-labelledby="pasar-lista">
              <header className={styles.cabecera}>
                <span className={k.hoja} style={conColor(`color-mix(in srgb, ${color} 84%, #000)`)} aria-hidden><small>{semana(diaDe(actual))}</small><b>{numero(diaDe(actual))}</b><small>{mes(diaDe(actual))}</small></span>
                <div><h2 id="pasar-lista">Pasar lista</h2>
                  <p><span>{mayuscula(etiquetaLarga(diaDe(actual)))}</span><span><Clock size={14} aria-hidden />{hora(actual.inicio)}</span><span><Timer size={14} aria-hidden />{actual.minutos} min</span>
                    {espacio(actual.espacio_id) && <span><MapPin size={14} aria-hidden />{espacio(actual.espacio_id)}</span>}</p>
                  {actual.notas && <p className={styles.notas}>{actual.notas}</p>}</div>
                <button type="button" className={ui.btnSec} onClick={restoPresentes} disabled={!guardadas || ocupado || marcados === filas.length}><CheckCheck size={17} aria-hidden />{marcados ? 'Resto presentes' : 'Todos presentes'}</button>
              </header>
              {!guardadas ? <p className={styles.espera}>{cargando ? 'Cargando la lista…' : 'No se ha podido cargar la lista de este entrenamiento.'}</p> : <ul className={styles.lista}>
                {filas.map(f => {
                  const medico = MEDICO[f.estado_medico], m = marcas[f.jugador_id];
                  return <li key={f.jugador_id} style={m && conColor(MARCA[m].color)} data-marcado={m ? '' : undefined}>
                    <Avatar nombre={f.nombre} />
                    <span className={styles.nombre}><b>{f.nombre}</b>{medico && <span className={`${ui.badge} ${medico[1]}`}>{medico[0]}</span>}</span>
                    <span className={styles.marcas} role="group" aria-label={`Asistencia de ${f.nombre}`}>
                      {MARCAS.map(x => <button key={x.id} type="button" style={conColor(x.color)} aria-pressed={m === x.id} aria-label={x.largo} title={x.largo} disabled={ocupado}
                        onClick={() => marcar(f.jugador_id, x.id)}><x.Icono size={15} aria-hidden />{x.corto}</button>)}
                    </span>
                  </li>;
                })}
              </ul>}
              <footer className={styles.pie}>
                <span className={styles.progreso}><b>{marcados}</b> de {filas.length} marcados{sucio && <em>Sin guardar</em>}</span>
                {sucio && <button type="button" className={ui.btnGhost} disabled={guardando} onClick={() => setBorrador({})}>Deshacer</button>}
                <button type="button" className={ui.btn} onClick={guardar} disabled={ocupado || !sucio}>{guardando ? 'Guardando…' : 'Guardar asistencia'}</button>
              </footer>
            </section>}

            <aside className={styles.lado}>
              {actual && <section className={styles.tarjeta} aria-labelledby="esta-sesion">
                <h2 id="esta-sesion">Este entrenamiento</h2>
                <div className={styles.reparto} aria-hidden>{MARCAS.map(m => cuenta(m.id) > 0 && <i key={m.id} style={{ flexGrow: cuenta(m.id), background: m.color }} />)}{marcados < filas.length && <i style={{ flexGrow: filas.length - marcados }} />}</div>
                <ul className={styles.recuento}>
                  {MARCAS.map(m => <li key={m.id} data-cero={!cuenta(m.id) || undefined} style={conColor(m.color)}><span><m.Icono size={13} aria-hidden /></span>{m.largo}<b>{cuenta(m.id)}</b></li>)}
                  {marcados < filas.length && <li data-cero><span />Sin marcar<b>{filas.length - marcados}</b></li>}
                </ul>
              </section>}
              <section className={styles.tarjeta} aria-labelledby="evolucion">
                <h2 id="evolucion">Evolución</h2>
                {ultimos.length ? <><ol className={styles.grafico}>{ultimos.map(s => {
                  const pct = pctDe(datos.marcas[s.id])!, d = diaDe(s);
                  return <li key={s.id} data-actual={s.id === sel || undefined} title={`${etiquetaLarga(d)}: ${pct} %`}>
                    <b>{pct}</b><span><i style={{ height: `${Math.max(pct, 2)}%` }} /></span><small>{numero(d)}<br />{mes(d)}</small></li>;
                })}</ol><p className={ui.help}>Porcentaje de asistencia en {ultimos.length === 1 ? 'el último entrenamiento' : `los últimos ${ultimos.length} entrenamientos`} con lista.</p></>
                  : <p className={ui.help}>Aparecerá aquí cuando guardes la primera lista.</p>}
              </section>
            </aside>
          </div>

          <section className={styles.tarjeta} aria-labelledby="temporada">
            <header className={styles.cabecera}><div><h2 id="temporada">Resumen de la temporada</h2></div>
              <Desplegable etiqueta="Ordenar jugadores" valor={orden} cambiar={v => setOrden(v as Orden)} opciones={[['apellidos', 'Por apellidos'], ['menos', 'Menor asistencia primero'], ['mas', 'Mayor asistencia primero']]} /></header>
            <ul className={styles.temporada}>{ordenadas.map(f => {
              const pct = pctJugador(f), medico = MEDICO[f.estado_medico];
              return <li key={f.jugador_id}>
                <Avatar nombre={f.nombre} />
                <span className={styles.nombre}><b>{f.nombre}</b>{medico && <span className={`${ui.badge} ${medico[1]}`}>{medico[0]}</span>}</span>
                <span className={styles.racha}>{ultimos.map(s => {
                  const m = datos.marcas[s.id]?.[f.jugador_id], x = m && MARCA[m], texto = `${semana(diaDe(s))} ${numero(diaDe(s))} ${mes(diaDe(s))}: ${x ? x.largo.toLowerCase() : 'sin marcar'}`;
                  return <i key={s.id} role="img" aria-label={texto} title={texto} style={x && conColor(x.color)} data-marcado={x ? '' : undefined}>{x && <x.Icono size={12} strokeWidth={3} aria-hidden />}</i>;
                })}</span>
                <span className={styles.medidor}><span><i style={{ width: `${pct ?? 0}%`, background: pct === null ? undefined : tono(pct) }} /></span><b style={pct === null ? undefined : { color: tono(pct) }}>{pct === null ? '—' : `${pct} %`}</b></span>
                <span className={styles.cifras}>{f.sesiones ? <><b>{f.presentes}</b> de {f.sesiones}{f.faltas > 0 && <> · <b>{f.faltas}</b> {f.faltas === 1 ? 'falta' : 'faltas'}</>}</> : 'Sin sesiones'}</span>
              </li>;
            })}</ul>
            <div className={styles.leyenda}>{MARCAS.map(m => <span key={m.id} style={conColor(m.color)}><i><m.Icono size={11} strokeWidth={3} aria-hidden /></i>{m.largo}</span>)}</div>
            <p className={`${ui.help} ${styles.ayuda}`}>Cuentan como asistencia «Presente» y «Tarde». El estado médico lo actualiza fisioterapia; no se muestra el detalle de la lesión.</p>
          </section>
        </>}
    </>}

    {aviso && <p className={`${vistas.toast} ${aviso.tipo === 'error' ? ui.alert : ui.success}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}

    {nueva && <NuevoEntrenamiento equipo={equipo} nombreEquipo={elegido?.nombre} espacios={espacios} cerrar={() => setNueva(false)}
      hecho={id => { setNueva(false); setAviso({ tipo: 'ok', texto: 'Entrenamiento creado.' }); cargarEquipo(equipo, id); }} />}
  </div>;
}

function NuevoEntrenamiento({ equipo, nombreEquipo, espacios, cerrar, hecho }: { equipo: string; nombreEquipo?: string; espacios: Opcion[]; cerrar: () => void; hecho: (id?: string) => void }) {
  const [dia, setDia] = useState(diaMadrid());
  const [hh, setHh] = useState('18:00');
  const [minutos, setMinutos] = useState(90);
  const [espacio, setEspacio] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();

  const crear = () => empezar(async () => {
    const r = await guardarRecurso<{ id: string }>('entrenamientos', {
      equipo_id: equipo, inicio: aIso(dia, aMinutos(hh)), minutos, espacio_id: espacio || null, notas: notas.trim() || null,
    });
    if (!r.ok) return setError(r.error ?? 'No se ha podido crear.');
    hecho(r.data?.id);
  });
  const empieza = /^\d{2}:\d{2}$/.test(hh) ? aMinutos(hh) : null;
  return <Ventana titulo="Nuevo entrenamiento" nota="Después podrás pasar lista desde aquí." Icono={Dumbbell} color="#157a43" cerrar={cerrar} enviar={crear} error={error}
    tituloLado="Así quedará" lado={<Tarjeta arriba={dia ? etiquetaLarga(dia) : 'Sin día'} grande={empieza === null ? '—' : `${hhmm(empieza)} – ${hhmm((empieza + minutos) % 1440)}`} abajo={nombreEquipo}
      lineas={[['Duración', `${minutos} min`], ['Espacio', espacios.find(e => e.id === espacio)?.label ?? 'Sin indicar'], ['Notas', notas.trim()]]} />}
    acciones={<><button type="button" className={ui.btnSec} onClick={cerrar}>Cancelar</button>
      <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Creando…' : 'Crear entrenamiento'}</button></>}>
    <Bloque titulo="Cuándo"><div className={ui.form}>
      <label className={ui.field}><span className={ui.label}>Día</span>
        <input className={ui.input} type="date" value={dia} onChange={e => setDia(e.target.value)} required /></label>
      <label className={ui.field}><span className={ui.label}>Hora</span>
        <input className={ui.input} type="time" step={300} value={hh} onChange={e => setHh(e.target.value)} required /></label>
      <Botones etiqueta="Duración" valor={minutos} cambiar={setMinutos} opciones={[45, 60, 75, 90, 105, 120].map(m => [m, `${m} min`] as const)} />
    </div></Bloque>
    <Bloque titulo="Dónde y qué se hace"><div className={ui.form}>
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Espacio</span>
        <select className={ui.select} value={espacio} onChange={e => setEspacio(e.target.value)}>
          <option value="">Sin indicar</option>
          {espacios.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select></label>
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Notas</span>
        <textarea className={ui.textarea} value={notas} onChange={e => setNotas(e.target.value)} rows={3} placeholder="Contenido de la sesión, material…" /></label>
    </div></Bloque>
  </Ventana>;
}
