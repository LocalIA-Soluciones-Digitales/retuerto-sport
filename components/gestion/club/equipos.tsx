'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowUpRight, House, Pencil, Plane, Plus, Shirt, UserRoundX, Users } from 'lucide-react';
import { CATEGORIAS, ordenarEquipos, tinte, categoriaDe, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opciones } from '@/lib/gestion/datos';
import type { FichaFederacion, PartidoFicha } from '@/lib/gestion/federacion';
import { fechaCorta, hora } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import type { Fila } from '../campos';
import pn from '../economia/panel.module.css';
import { Buscador, normal } from '../listas';
import { Formulario } from '../formulario';
import { Plegar, PlegarTodo, usePlegado } from '../plegado';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import { Bloque, Tarjeta, Ventana } from '../ventana';
import styles from './equipos.module.css';

/** noAptos: null si el rol no puede ver el estado médico. */
export interface Plantilla { total: number; noAptos: number | null }
export interface Tecnico { staff_id: string; nombre: string; funcion: string | null }

const FUNCION: Record<string, string> = { entrenador: 'Entrenador/a', segundo: 'Segundo/a', delegado: 'Delegado/a', preparador: 'Prep. físico' };
const RACHA = { W: ['V', 'Victoria'], D: ['E', 'Empate'], L: ['D', 'Derrota'] } as const;
const PUESTO: Record<string, string> = { portero: 'Portero/a', defensa: 'Defensa', medio: 'Medio', delantero: 'Delantero/a' };

const cuando = (p: PartidoFicha) => p.fecha ? `${fechaCorta(p.fecha)}${p.sinHora ? '' : ` · ${hora(p.fecha)}`}` : 'Sin fecha';

function Escudo({ src, nombre, size = 28 }: { src: string | null; nombre: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- escudo ya recortado (webp)
  return src ? <img src={src} alt="" width={size} height={size} loading="lazy" className={styles.escudo} /> : <span className={styles.sinEscudo} style={{ width: size, height: size }} aria-hidden>{nombre.slice(0, 2).toUpperCase()}</span>;
}

function Racha({ racha }: { racha: FichaFederacion['racha'] }) {
  if (!racha.length) return null;
  return <span className={styles.racha} role="img" aria-label={`Últimos resultados: ${racha.map(r => RACHA[r][1]).join(', ')}`}>
    {racha.map((r, i) => <i key={i} data-r={r}>{RACHA[r][0]}</i>)}
  </span>;
}

function Partido({ p, titulo }: { p: PartidoFicha; titulo: string }) {
  return <div className={styles.partido}>
    <Escudo src={p.escudo} nombre={p.rival} />
    <span className={styles.partidoTexto}><small>{titulo} · {cuando(p)}</small><b>{p.rival}</b></span>
    {p.marcador ? <span className={styles.marcador} data-r={p.resultado ?? undefined}>{p.marcador}</span>
      : <span className={styles.lugar}>{p.casa ? <House size={13} aria-hidden /> : <Plane size={13} aria-hidden />}{p.casa ? 'Casa' : 'Fuera'}</span>}
  </div>;
}

/** Equipos por categoría con su liga, racha, partidos y cuerpo técnico. Al pulsar uno se abre su ficha. */
export function TableroEquipos({ equipos, plantillas, tecnicos, fichas, semana, opciones, puedeEscribir, puedeAsignar }: {
  equipos: Fila[]; plantillas: Record<string, Plantilla>; tecnicos: Record<string, Tecnico[]>; fichas: Record<string, FichaFederacion>;
  semana: { casa: number; fuera: number }; opciones: Opciones; puedeEscribir: boolean; puedeAsignar: boolean;
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [editando, setEditando] = useState<Fila | 'nuevo' | null>(null);
  const [asignando, setAsignando] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<Fila | null>(null);
  const { plegados, alternar, guardar } = usePlegado('equipos');
  const q = normal(buscar.trim());
  // Al buscar se enseña todo lo que coincide, aunque esté minimizado.
  const estaAbierto = (id: string) => Boolean(q) || !plegados.has(id);
  const grupos = useMemo(() => {
    const lista = ordenarEquipos(equipos as unknown as (EquipoPanel & Fila)[]).filter(e => !q || normal(e.nombre).includes(q)
      || normal(categoriaDe(e.categoria).nombre).includes(q) || (tecnicos[e.id] ?? []).some(t => normal(t.nombre).includes(q)));
    return CATEGORIAS.map(c => ({ c, lista: lista.filter(e => categoriaDe(e.categoria).id === c.id) })).filter(g => g.lista.length);
  }, [equipos, q, tecnicos]);

  const activos = equipos.filter(e => e.activo);
  const conFicha = activos.map(e => fichas[String(e.slug)]).filter(Boolean) as FichaFederacion[];
  const enActas = new Set(conFicha.flatMap(f => f.plantilla.map(j => j.id))).size;
  const arriba = conFicha.filter(f => f.puesto && f.puesto <= 3).length;
  const lideres = conFicha.filter(f => f.puesto === 1).length;
  const victorias = conFicha.reduce((s, f) => s + f.ganados, 0), jugados = conFicha.reduce((s, f) => s + f.jugados, 0);
  const sinTecnico = activos.filter(e => !(tecnicos[String(e.id)] ?? []).length).length;
  const fichasPanel = Object.values(plantillas).reduce((s, p) => s + p.total, 0);

  return <section className={ui.section}>
    <div className={pn.panel}><div className={`${pn.kpis} ${styles.kpis}`}>
      <div className={pn.kpi} data-tono="destacado"><span className={pn.kpiLabel}>Equipos</span><span className={pn.kpiValor}>{activos.length}</span><span className={pn.kpiSub}>en <b>{grupos.length}</b> categorías</span></div>
      {conFicha.length > 0 && <>
        <div className={pn.kpi}><span className={pn.kpiLabel}>Entre los tres primeros</span><span className={pn.kpiValor}>{arriba}</span><span className={pn.kpiSub}><b>{lideres}</b> {lideres === 1 ? 'líder' : 'líderes'} de su grupo</span></div>
        <div className={pn.kpi}><span className={pn.kpiLabel}>Victorias</span><span className={pn.kpiValor}>{victorias}</span><span className={pn.kpiSub}>de <b>{jugados}</b> partidos{jugados ? ` · ${Math.round(victorias / jugados * 100)} %` : ''}</span></div>
        <div className={pn.kpi}><span className={pn.kpiLabel}>Próximos 7 días</span><span className={pn.kpiValor}>{semana.casa + semana.fuera}</span><span className={pn.kpiSub}><b>{semana.casa}</b> en casa · <b>{semana.fuera}</b> fuera</span></div>
      </>}
      <div className={pn.kpi}><span className={pn.kpiLabel}>Jugadores</span><span className={pn.kpiValor}>{enActas || fichasPanel}</span><span className={pn.kpiSub}>{enActas ? <>en actas · <b>{fichasPanel}</b> fichas en el panel</> : 'fichas en el panel'}</span></div>
      <div className={pn.kpi} data-tono={sinTecnico ? 'critico' : undefined}><span className={pn.kpiLabel}>Sin cuerpo técnico</span><span className={pn.kpiValor}>{sinTecnico}</span><span className={pn.kpiSub}>{sinTecnico ? 'equipos por asignar' : 'todos asignados'}</span></div>
    </div></div>

    <div className={ui.toolbar}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Equipo, categoría o técnico…" etiqueta="Buscar equipos" />
      {!q && grupos.length > 0 && <PlegarTodo categorias={grupos.map(g => g.c.id)} plegados={plegados} guardar={guardar} />}
      {puedeEscribir && <button className={`${ui.btn} ${styles.anadir}`} onClick={() => setEditando('nuevo')}><Plus size={17} aria-hidden />Añadir equipo</button>}
    </div>

    {grupos.length === 0 ? <p className={ui.empty}>{equipos.length ? 'Nada coincide con la búsqueda.' : 'Todavía no hay equipos.'}</p> : grupos.map(({ c, lista }) => <div key={c.id} className={styles.grupo} style={tinte(c.color)}>
      <h2 className={styles.grupoCab}>{c.nombre}{c.edad && <span>{c.edad}</span>}<small>{lista.length} {lista.length === 1 ? 'equipo' : 'equipos'}</small>
        {!q && <span className={styles.plegarCat}><Plegar abierto={estaAbierto(c.id)} nombre={c.nombre} controla={`cat-${c.id}`} alternar={() => alternar(c.id)} /></span>}</h2>
      <ul id={`cat-${c.id}`} hidden={!estaAbierto(c.id)} className={styles.tarjetas}>{lista.map(e => {
        const f = fichas[e.slug];
        const tec = tecnicos[e.id] ?? [];
        const p = plantillas[e.id];
        const desplegado = estaAbierto(e.id);
        return <li key={e.id} className={styles.tarjeta} data-inactivo={!e.activo || undefined} data-plegado={!desplegado || undefined} onClick={() => setAbierto(e)}>
          <div className={styles.cab}>
            <div><button type="button" onClick={ev => { ev.stopPropagation(); setAbierto(e); }} aria-haspopup="dialog">{e.nombre}</button>
              <small>{f?.competicion || (e.activo ? 'Sin competición enlazada' : 'Inactivo')}</small></div>
            {f?.puesto && <p className={styles.puesto}>{f.puesto}<sup>º</sup><small>de {f.equipos}</small></p>}
            {!q && <Plegar abierto={desplegado} nombre={e.nombre} controla={`equipo-${e.id}`} alternar={() => alternar(e.id)} />}
          </div>
          <div id={`equipo-${e.id}`} hidden={!desplegado} className={styles.cuerpo}>
          {f ? <>
            <div className={styles.numeros}>
              <p><b>{f.puntos ?? '–'}</b>puntos</p><p><b>{f.jugados}</b>jugados</p>
              <p><b>{f.ganados}<i>-</i>{f.empatados}<i>-</i>{f.perdidos}</b>V-E-D</p><p><b>{f.gf}<i>:</i>{f.gc}</b>goles</p>
            </div>
            <div className={styles.partidos}>
              {f.proximos[0] ? <Partido p={f.proximos[0]} titulo="Próximo" /> : <p className={styles.nada}>Sin partidos programados</p>}
              {f.ultimo && <Partido p={f.ultimo} titulo="Último" />}
            </div>
          </> : <p className={styles.nada}>La federación no tiene datos de este equipo. Revisa su identificador web.</p>}
          <div className={styles.pie}>
            {tec.length ? <span className={styles.tecnico}><Avatar nombre={tec[0]!.nombre} /><span><b>{tec[0]!.nombre}</b><small>{FUNCION[tec[0]!.funcion ?? ''] ?? ''}{tec.length > 1 ? ` y ${tec.length - 1} más` : ''}</small></span></span>
              : <span className={styles.sinTecnico}><UserRoundX size={15} aria-hidden />Sin cuerpo técnico</span>}
            {f?.racha.length ? <Racha racha={f.racha} /> : <span className={styles.lugar}><Users size={13} aria-hidden />{p?.total ?? 0}</span>}
          </div>
          </div>
        </li>;
      })}</ul>
    </div>)}

    {abierto && <Ficha equipo={abierto} ficha={fichas[String(abierto.slug)]} plantilla={plantillas[String(abierto.id)]} tecnicos={tecnicos[String(abierto.id)] ?? []}
      cerrar={() => setAbierto(null)} editar={puedeEscribir ? () => { setEditando(abierto); setAbierto(null); } : undefined}
      asignar={puedeAsignar ? () => { setAsignando(String(abierto.id)); setAbierto(null); } : undefined} />}
    {asignando && <Formulario recurso={RECURSOS.equipo_staff} fila={null} fijos={{ equipo_id: asignando }} titulo="Asignar cuerpo técnico" opciones={opciones} puedeEscribir
      cerrar={() => setAsignando(null)} guardado={() => { setAsignando(null); router.refresh(); }} />}
    {editando && <Formulario recurso={RECURSOS.equipos} fila={editando === 'nuevo' ? null : editando} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)} guardado={() => { setEditando(null); router.refresh(); }} />}
  </section>;
}

function Ficha({ equipo, ficha: f, plantilla, tecnicos, cerrar, editar, asignar }: {
  equipo: Fila; ficha?: FichaFederacion; plantilla?: Plantilla; tecnicos: Tecnico[]; cerrar: () => void; editar?: () => void; asignar?: () => void;
}) {
  const maxMin = Math.max(1, ...(f?.plantilla ?? []).map(j => j.minutos));
  const c = categoriaDe(equipo.categoria);
  return <Ventana titulo={String(equipo.nombre)} nota={[c.nombre, c.edad, f?.competicion].filter(Boolean).join(' · ')} Icono={Shirt} color={c.color} cerrar={cerrar}
    tituloLado="El equipo" lado={<>
      {f && <Tarjeta arriba="Clasificación" grande={f.puesto ? `${f.puesto}º` : 'Sin puesto'} abajo={`${f.puntos ?? 0} puntos en ${f.jugados} partidos`}
        lineas={[['Ganados', f.ganados], ['Empatados', f.empatados], ['Perdidos', f.perdidos], ['Goles', `${f.gf} a favor · ${f.gc} en contra`]]} />}
      <Bloque titulo="Cuerpo técnico">
        {tecnicos.length ? <ul className={styles.tecnicos}>{tecnicos.map(t => <li key={t.staff_id} className={styles.tecnico}><Avatar nombre={t.nombre} /><span><b>{t.nombre}</b><small>{FUNCION[t.funcion ?? ''] ?? ''}</small></span></li>)}</ul>
          : <p className={styles.sinTecnico}><UserRoundX size={15} aria-hidden />Nadie asignado todavía</p>}
        {asignar && <button type="button" className={`${ui.btnSec} ${ui.small}`} onClick={asignar}><Plus size={15} aria-hidden />Asignar persona</button>}
      </Bloque>
    </>}
    izquierda={<Link className={ui.btnSec} href={`/gestion/jugadores?equipo=${equipo.id}`}><Users size={16} aria-hidden />{plantilla?.total ?? 0} fichas{plantilla?.noAptos ? ` · ${plantilla.noAptos} no aptos` : ''}</Link>}
    acciones={<>
      {f && <a className={ui.btnSec} href={`/equipos/${equipo.slug}`} target="_blank" rel="noreferrer">Ver en la web<ArrowUpRight size={15} aria-hidden /></a>}
      {editar && <button type="button" className={ui.btn} onClick={editar}><Pencil size={15} aria-hidden />Editar</button>}
    </>}>
    {f && f.proximos.length > 0 && <Bloque titulo="Próximos partidos"><div className={styles.partidos}>{f.proximos.map(p => <Partido key={p.id} p={p} titulo={`Jornada ${p.jornada}`} />)}</div></Bloque>}
    {f && f.plantilla.length > 0 && <Bloque titulo="Plantilla según las actas" extra={`${f.plantilla.length} jugadores`}>
      <ul className={styles.plantilla}>{f.plantilla.map(j => <li key={j.id}>
        <b className={styles.dorsal}>{j.dorsal ?? '–'}</b>
        <span className={styles.partidoTexto}><b>{j.nombre}</b><small>{[j.puesto && PUESTO[j.puesto], `${j.partidos} ${j.partidos === 1 ? 'partido' : 'partidos'}`, `${j.titular} de titular`].filter(Boolean).join(' · ')}</small></span>
        <span className={styles.minutos} title={`${j.minutos} minutos`}><i style={{ width: `${j.minutos / maxMin * 100}%` }} /><small>{j.minutos}′</small></span>
        <span className={styles.goles} data-cero={!j.goles || undefined}>{j.goles} {j.goles === 1 ? 'gol' : 'goles'}</span>
      </li>)}</ul></Bloque>}
    {f && !f.proximos.length && !f.plantilla.length && <p className={ui.notice}>Todavía no hay partidos programados ni actas de este equipo.</p>}
    {!f && <p className={ui.notice}>La federación no tiene datos con el identificador «{String(equipo.slug)}».</p>}
  </Ventana>;
}
