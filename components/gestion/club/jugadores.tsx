'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { CameraOff, Check, HeartPulse, House, Plus, Shirt, TriangleAlert } from 'lucide-react';
import { CATEGORIAS, categoriaDe, ordenarEquipos, tinte, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { FilterMenu } from '../../filter-menu';
import type { Fila } from '../campos';
import pn from '../economia/panel.module.css';
import { Buscador, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import { Plegar, PlegarTodo, usePlegado } from '../plegado';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import styles from './jugadores.module.css';

interface Jugador extends Fila {
  id: string; nombre: string; apellidos: string | null; equipo_id: string | null; familia_id: string | null;
  fecha_nacimiento?: string | null; dorsal: number | null; estado_medico?: string; autoriza_imagen: boolean; activo: boolean;
}
type Ver = 'activos' | 'faltan' | 'imagen' | 'noaptos' | 'bajas';
type Orden = 'equipo' | 'apellidos' | 'edad';

const completo = (j: Jugador) => `${j.nombre} ${j.apellidos ?? ''}`.trim();
const MEDICO: Record<string, string> = { recuperacion: 'En recuperación', lesionado: 'Lesionado' };

/** Años cumplidos hoy. */
function edad(nacimiento: string, hoy: string) {
  const [a, b] = [nacimiento.split('-').map(Number), hoy.split('-').map(Number)];
  return b[0]! - a[0]! - (b[1]! < a[1]! || (b[1] === a[1] && b[2]! < a[2]!) ? 1 : 0);
}

/** Lo que falta en la ficha (solo de lo que este perfil puede ver). */
const faltas = (j: Jugador) => [
  j.equipo_id ? null : 'equipo', j.dorsal == null ? 'dorsal' : null,
  'fecha_nacimiento' in j && !j.fecha_nacimiento ? 'fecha de nacimiento' : null, j.familia_id ? null : 'familia',
].filter(Boolean) as string[];

/** Jugadores agrupados por equipo, con lo que falta en cada ficha a la vista. */
export function ListaJugadores({ jugadores, equipos, opciones, puedeEscribir, equipoInicial }: {
  jugadores: Fila[]; equipos: EquipoPanel[]; opciones: Opciones; puedeEscribir: boolean; equipoInicial?: string;
}) {
  const router = useRouter();
  const todos = jugadores as Jugador[];
  const [buscar, setBuscar] = useState('');
  const [equipo, setEquipo] = useState(equipoInicial ?? '');
  const [ver, setVer] = useState<Ver>('activos');
  const [orden, setOrden] = useState<Orden>('equipo');
  const [limite, setLimite] = useState(120);
  const [editando, setEditando] = useState<Fila | 'nuevo' | null>(null);
  const { plegados, alternar, guardar } = usePlegado('jugadores');
  const hoy = diaMadrid();

  const lista = useMemo(() => ordenarEquipos(equipos), [equipos]);
  const porId = useMemo(() => new Map(lista.map(e => [e.id, e])), [lista]);
  const enEquipo = equipo ? todos.filter(j => j.equipo_id === equipo) : todos;
  const activos = enEquipo.filter(j => j.activo);
  const veMedico = todos.some(j => 'estado_medico' in j), veEdad = todos.some(j => 'fecha_nacimiento' in j);
  const conjuntos: Record<Ver, Jugador[]> = {
    activos, faltan: activos.filter(j => faltas(j).length), imagen: activos.filter(j => !j.autoriza_imagen),
    noaptos: activos.filter(j => j.estado_medico && j.estado_medico !== 'apto'), bajas: enEquipo.filter(j => !j.activo),
  };
  const q = normal(buscar.trim());
  const visibles = conjuntos[ver].filter(j => !q || normal(`${completo(j)} ${porId.get(j.equipo_id ?? '')?.nombre ?? ''} ${j.dorsal ?? ''}`).includes(q));
  const alfabetico = (a: Jugador, b: Jugador) => (a.apellidos || a.nombre).localeCompare(b.apellidos || b.nombre, 'es') || a.nombre.localeCompare(b.nombre, 'es');
  const ordenados = [...visibles].sort(orden === 'edad' ? (a, b) => (a.fecha_nacimiento ?? '9').localeCompare(b.fecha_nacimiento ?? '9') || alfabetico(a, b)
    : orden === 'apellidos' ? alfabetico : (a, b) => (a.dorsal ?? 999) - (b.dorsal ?? 999) || alfabetico(a, b));
  const grupos = orden !== 'equipo' ? [] : [
    ...lista.map(e => ({ e: e as EquipoPanel | null, js: ordenados.filter(j => j.equipo_id === e.id) })),
    { e: null, js: ordenados.filter(j => !j.equipo_id || !porId.has(j.equipo_id)) },
  ].filter(g => g.js.length);
  const categorias = [
    ...CATEGORIAS.map(c => ({ id: c.id as string, nombre: c.nombre, edad: c.edad, color: c.color, gs: grupos.filter(g => g.e && categoriaDe(g.e.categoria).id === c.id) })),
    { id: 'sin', nombre: 'Sin equipo', edad: '', color: categoriaDe(undefined).color, gs: grupos.filter(g => !g.e) },
  ].filter(c => c.gs.length);
  // Al buscar o elegir un equipo se enseña todo lo que coincide, aunque esté minimizado.
  const plegable = !q && !equipo;
  const estaAbierto = (id: string) => !plegable || !plegados.has(id);

  const edades = veEdad ? activos.filter(j => j.fecha_nacimiento).map(j => edad(j.fecha_nacimiento!, hoy)) : [];
  const conEquipo = new Set(activos.map(j => j.equipo_id).filter(Boolean)).size;
  const elegido = porId.get(equipo);
  const pct = (n: number) => activos.length ? Math.round(n / activos.length * 100) : 0;
  const filtrar = (f: () => void) => { f(); setLimite(120); };

  const ficha = (j: Jugador, conNombreEquipo: boolean) => {
    const falta = faltas(j), e = porId.get(j.equipo_id ?? '');
    return <li key={j.id}><button type="button" className={styles.jugador} data-baja={!j.activo || undefined} style={tinte(categoriaDe(e?.categoria).color)} onClick={() => setEditando(j)}>
      <span className={styles.dorsal} data-sin={j.dorsal == null || undefined}>{j.dorsal ?? '–'}</span>
      <Avatar nombre={completo(j)} />
      <span className={styles.nombre}>
        <b>{completo(j)}</b>
        <small>{[conNombreEquipo ? e?.nombre ?? 'Sin equipo' : null, j.fecha_nacimiento ? `${edad(j.fecha_nacimiento, hoy)} años · ${fecha(j.fecha_nacimiento)}` : null].filter(Boolean).join(' · ') || (falta.length ? '' : 'Ficha completa')}</small>
        {(falta.length > 0 || (j.estado_medico && j.estado_medico !== 'apto') || !j.activo) && <span className={styles.avisos}>
          {!j.activo && <i>Baja</i>}
          {j.estado_medico && j.estado_medico !== 'apto' && <i data-tono="critico"><HeartPulse size={12} aria-hidden />{MEDICO[j.estado_medico] ?? j.estado_medico}</i>}
          {falta.length > 0 && <i data-tono="aviso">Falta {falta.join(', ')}</i>}
        </span>}
      </span>
      {!j.autoriza_imagen && <span className={styles.imagen} title="No autoriza el uso de su imagen"><CameraOff size={16} aria-label="No autoriza el uso de su imagen" /></span>}
    </button></li>;
  };

  return <section className={ui.section}>
    <div className={pn.panel}><div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado"><span className={pn.kpiLabel}>{elegido?.nombre ?? 'Jugadores'}</span><span className={pn.kpiValor}>{activos.length}</span><span className={pn.kpiSub}>{equipo ? 'jugadores en activo' : <>en <b>{conEquipo}</b> equipos</>}</span></div>
      {edades.length > 0 && <div className={pn.kpi}><span className={pn.kpiLabel}>Edad media</span><span className={pn.kpiValor}>{(edades.reduce((a, b) => a + b, 0) / edades.length).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</span><span className={pn.kpiSub}>de <b>{Math.min(...edades)}</b> a <b>{Math.max(...edades)}</b> años</span></div>}
      <div className={pn.kpi}><span className={pn.kpiLabel}>Fichas completas</span><span className={pn.kpiValor}>{pct(activos.length - conjuntos.faltan.length)} %</span><span className={pn.kpiSub}>{conjuntos.faltan.length ? <><b>{conjuntos.faltan.length}</b> con datos por rellenar</> : 'No falta ningún dato'}</span>
        <span className={pn.pista}><i style={{ width: `${pct(activos.length - conjuntos.faltan.length)}%`, background: 'var(--bien)' }} /></span></div>
      <div className={pn.kpi}><span className={pn.kpiLabel}>Autorizan imagen</span><span className={pn.kpiValor}>{pct(activos.length - conjuntos.imagen.length)} %</span><span className={pn.kpiSub}><b>{conjuntos.imagen.length}</b> no pueden salir en fotos</span>
        <span className={pn.pista}><i style={{ width: `${pct(activos.length - conjuntos.imagen.length)}%`, background: 'var(--bien)' }} /></span></div>
      {veMedico && <div className={pn.kpi} data-tono={conjuntos.noaptos.length ? 'critico' : undefined}><span className={pn.kpiLabel}>No aptos</span><span className={pn.kpiValor}>{conjuntos.noaptos.length}</span><span className={pn.kpiSub}>lesionados o en recuperación</span></div>}
    </div></div>

    <div className={`${ls.barra} ${styles.filtros}`}>
      <Buscador valor={buscar} cambiar={v => filtrar(() => setBuscar(v))} placeholder="Buscar por nombre, equipo o dorsal…" etiqueta="Buscar jugadores" />
      <FilterMenu name="Equipo" className={styles.menu} label={elegido?.nombre ?? 'Todos los equipos'} color={elegido ? categoriaDe(elegido.categoria).color : undefined} icon={<Shirt size={17} aria-hidden />}>
        <button type="button" className={styles.opcion} aria-pressed={!equipo} onClick={() => filtrar(() => setEquipo(''))}><span>Todos los equipos</span>{!equipo ? <Check size={16} aria-hidden /> : <small>{todos.filter(j => j.activo).length}</small>}</button>
        {CATEGORIAS.map(c => ({ c, es: lista.filter(e => categoriaDe(e.categoria).id === c.id) })).filter(g => g.es.length).map(({ c, es }) => <div key={c.id} style={tinte(c.color)}>
          <p className={styles.categoria}>{c.nombre}</p>
          {es.map(e => <button key={e.id} type="button" className={styles.opcion} aria-pressed={equipo === e.id} onClick={() => filtrar(() => setEquipo(e.id))}>
            <span>{e.nombre}</span>{equipo === e.id ? <Check size={16} aria-hidden /> : <small>{todos.filter(j => j.activo && j.equipo_id === e.id).length}</small>}</button>)}
        </div>)}
      </FilterMenu>
      <Segmento etiqueta="Qué jugadores" valor={ver} cambiar={v => filtrar(() => setVer(v))} opciones={[
        { valor: 'activos', texto: 'En activo', n: activos.length },
        { valor: 'faltan', texto: 'Faltan datos', n: conjuntos.faltan.length, tono: conjuntos.faltan.length ? 'critico' : undefined },
        { valor: 'imagen', texto: 'Sin imagen', n: conjuntos.imagen.length },
        ...(veMedico ? [{ valor: 'noaptos' as const, texto: 'No aptos', n: conjuntos.noaptos.length }] : []),
        ...(conjuntos.bajas.length || ver === 'bajas' ? [{ valor: 'bajas' as const, texto: 'Bajas', n: conjuntos.bajas.length }] : []),
      ]} />
      <span className={ls.fin}>
        {plegable && orden === 'equipo' && categorias.length > 0 && <PlegarTodo categorias={categorias.map(c => c.id)} plegados={plegados} guardar={guardar} />}
        <Desplegable etiqueta="Ordenar jugadores" valor={orden} cambiar={v => filtrar(() => setOrden(v as Orden))} opciones={[['equipo', 'Por equipo y dorsal'], ['apellidos', 'Por apellidos'], ...(veEdad ? [['edad', 'De mayor a menor'] as const] : [])]} />
        {puedeEscribir && <button className={ui.btn} onClick={() => setEditando('nuevo')}><Plus size={17} aria-hidden />Añadir jugador</button>}
      </span>
    </div>

    {!visibles.length ? <p className={ui.empty}>{!todos.length ? 'Todavía no hay jugadores.' : q ? 'Nada coincide con la búsqueda.' : 'Ningún jugador en este grupo.'}</p>
      : orden === 'equipo' ? <div className={ls.grupos}>{categorias.map(c => { const n = c.gs.reduce((s, g) => s + g.js.length, 0); return <section key={c.id} className={styles.grupo} style={tinte(c.color)}>
        <h2 className={styles.grupoCab}>{c.nombre}{c.edad && <span>{c.edad}</span>}<small>{c.id !== 'sin' && `${c.gs.length} ${c.gs.length === 1 ? 'equipo' : 'equipos'} · `}{n} {n === 1 ? 'jugador' : 'jugadores'}</small>
          {plegable && <Plegar abierto={estaAbierto(c.id)} nombre={c.nombre} controla={`cat-${c.id}`} alternar={() => alternar(c.id)} />}</h2>
        <div id={`cat-${c.id}`} hidden={!estaAbierto(c.id)} className={ls.grupos}>{c.gs.map(({ e, js }) => {
        const incompletas = js.filter(j => faltas(j).length).length, id = e?.id ?? 'sin-equipo';
        return <section key={id} className={styles.equipo} data-plegado={!estaAbierto(id) || undefined}>
          <header><h3>{e?.nombre ?? 'Sin equipo'}</h3><span>{js.length} {js.length === 1 ? 'jugador' : 'jugadores'}</span>
            {incompletas > 0 && <em><TriangleAlert size={14} aria-hidden />{incompletas} {incompletas === 1 ? 'ficha incompleta' : 'fichas incompletas'}</em>}
            {plegable && <Plegar abierto={estaAbierto(id)} nombre={e?.nombre ?? 'Sin equipo'} controla={`equipo-${id}`} alternar={() => alternar(id)} />}</header>
          <ul id={`equipo-${id}`} hidden={!estaAbierto(id)} className={styles.rejilla}>{js.map(j => ficha(j, false))}</ul>
        </section>;
      })}</div></section>; })}</div>
      : <div className={styles.equipo}><ul className={styles.rejilla}>{ordenados.slice(0, limite).map(j => ficha(j, true))}</ul>
        {ordenados.length > limite && <button type="button" className={ls.mostrar} onClick={() => setLimite(l => l + 120)}>Mostrar más (quedan {ordenados.length - limite})</button>}</div>}

    <p className={styles.leyenda}><CameraOff size={14} aria-hidden />No autoriza el uso de su imagen<House size={14} aria-hidden />Sin familia no se le pueden emitir cuotas</p>

    {editando && <Formulario recurso={RECURSOS.jugadores} fila={editando === 'nuevo' ? null : editando} fijos={equipo ? { equipo_id: equipo } : {}} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)} guardado={() => { setEditando(null); router.refresh(); }} />}
  </section>;
}
