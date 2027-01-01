'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, Plus, TriangleAlert, X } from 'lucide-react';
import { accion, borrarRecurso, guardarRecurso, listarRecurso } from '@/lib/gestion/acciones';
import { aIso, aMinutos, diasSemana, enMadrid, etiquetaLarga, etiquetaRango, hhmm } from '@/lib/gestion/calendario';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, fecha as fmtFecha, lunesDe, sumarDias } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { CATEGORIAS, categoriaDe, tinte, type EquipoPanel } from '@/lib/gestion/categorias';
import type { PartidoCasa } from '@/lib/gestion/federacion';
import { SelectorFecha, useMovil } from './mini-calendario';
import { campoPorConfirmar, carriles, esDelEspacio, partidosDeSemana, tituloReserva, type Tramo } from './ocupacion';
import { QuienEntrena, type Sesion } from './quien-entrena';
import { Semana, type BloqueCal } from './semana';
import styles from './vistas.module.css';

export interface Reserva {
  id: string; espacio_id: string; equipo_id: string | null; titulo: string;
  fraccion: 'completo' | 'mitad_1' | 'mitad_2'; inicio: string; fin: string; notas: string | null;
}

interface Props {
  espacios: Opcion[];
  equipos: EquipoPanel[];
  /** Partidos en casa de la temporada según la federación. */
  partidos: PartidoCasa[];
  inicial: Reserva[];
  lunesInicial: string;
  editable: boolean;
}

const FRACCION = { completo: 'Campo entero', mitad_1: 'Mitad A', mitad_2: 'Mitad B' } as const;
export function CalendarioInstalaciones({ espacios, equipos, partidos, inicial, lunesInicial, editable }: Props) {
  const [lunes, setLunes] = useState(lunesInicial);
  const [espacio, setEspacio] = useState(espacios[0]?.id ?? '');
  const [reservas, setReservas] = useState(inicial);
  const [edicion, setEdicion] = useState<Reserva | { nueva: { dia: string; min: number; fraccion: Reserva['fraccion'] } } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [cargando, empezar] = useTransition();
  const primera = useRef(true);
  const movil = useMovil();
  const [diaSel, setDiaSel] = useState(diaMadrid());

  const dias = diasSemana(lunes);
  // En el móvil se ve un día (el elegido si cae en la semana; si no, el lunes).
  const dia = dias.includes(diaSel) ? diaSel : dias[0]!;
  const diasVista = movil ? [dia] : dias;
  const irA = (d: string) => { setDiaSel(d); setLunes(lunesDe(d)); };
  const paso = movil ? 1 : 7;
  const esp = espacios.find(e => e.id === espacio);
  const divisible = Boolean(esp?.divisible);

  const recargar = useCallback((desde: string) => empezar(async () => {
    const r = await listarRecurso<Reserva>('espacio_reservas', { inicio__gte: aIso(desde, 0), inicio__lt: aIso(sumarDias(desde, 7), 0) });
    if (r.ok && r.data) setReservas(r.data);
    else setAviso({ tipo: 'error', texto: r.error ?? 'No se han podido cargar las reservas.' });
  }), []);

  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    recargar(lunes);
  }, [lunes, recargar]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  const porId = new Map(equipos.map(e => [e.id, e]));
  const porSlug = new Map(equipos.map(e => [e.slug, e]));
  const colorDe = (clave: string) => categoriaDe((porId.get(clave) ?? porSlug.get(clave))?.categoria).color;
  const nombreEspacio = esp?.label ?? '';

  // Partidos en casa de la semana: los de este campo con hora van en la rejilla; el resto (sin hora, sin campo
  // confirmado o en otro campo), en la fila «Sin hora». Solo en los campos de fútbol, no en vestuarios ni salas.
  const campos = espacios.filter(e => e.divisible || partidos.some(p => esDelEspacio(p.campo, e.label)));
  const esCampo = campos.some(e => e.id === espacio);
  const semana = partidosDeSemana(partidos, dias);
  const enOtroEspacio = (p: PartidoCasa) => espacios.some(e => e.id !== espacio && esDelEspacio(p.campo, e.label));
  const enRejilla = esCampo ? semana.filter(p => p.desde !== null && esDelEspacio(p.campo, nombreEspacio)) : [];
  const sinHora = esCampo ? semana.filter(p => !enRejilla.includes(p) && !enOtroEspacio(p)) : [];

  const aqui = reservas.filter(r => r.espacio_id === espacio);
  const tramosPartido = enRejilla.map(p => ({ id: `p:${p.id}`, dia: p.dia, desde: p.desde!, hasta: p.desde! + p.minutos }));
  const tramosReserva = aqui.map(r => ({ r, t: { id: r.id, dia: enMadrid(r.inicio).dia, desde: enMadrid(r.inicio).min, hasta: enMadrid(r.fin).min } }));
  const pisa = (a: Tramo, b: Tramo) => a.dia === b.dia && a.desde < b.hasta && b.desde < a.hasta;
  // Solo se reparten en carriles los partidos y las reservas que coinciden con alguno.
  // Una reserva genérica («Partidos de liga») ya guarda el campo para ellos: queda detrás, sin aviso.
  const generica = (r: Reserva) => !r.equipo_id && /partido/i.test(r.titulo);
  const chocan = tramosReserva.filter(({ r, t }) => !generica(r) && tramosPartido.some(p => pisa(t, p)));
  const carril = carriles([...tramosPartido, ...chocan.map(c => c.t)]);

  const bloques: BloqueCal[] = [...[...aqui].sort((a, b) => Number(generica(b)) - Number(generica(a))).map(r => {
    const equipo = r.equipo_id ? porId.get(r.equipo_id)?.nombre : undefined;
    const titulo = tituloReserva(r.titulo, equipo);
    const c = carril.get(r.id);
    return {
      id: r.id, inicio: r.inicio, fin: r.fin, titulo,
      detalle: [divisible ? FRACCION[r.fraccion] : null, equipo && equipo !== titulo ? equipo : null].filter(Boolean).join(' · ') || undefined,
      color: r.equipo_id ? colorDe(r.equipo_id) : '#64748b',
      x: c?.x ?? (divisible && r.fraccion === 'mitad_2' ? 0.5 : 0),
      ancho: c?.ancho ?? (divisible && r.fraccion !== 'completo' ? 0.5 : 1),
      movible: editable,
    };
  }), ...enRejilla.map(p => ({
    id: `p:${p.id}`, inicio: aIso(p.dia, p.desde!), fin: aIso(p.dia, p.desde! + p.minutos), titulo: p.equipo, detalle: `contra ${p.rival}`,
    color: colorDe(p.slug), marca: p.marcador ?? 'Partido', solido: true, ...carril.get(`p:${p.id}`),
  }))];
  const hayPartidos = enRejilla.length + sinHora.length > 0;
  const filasSinHora = Math.max(0, ...diasVista.map(d => sinHora.filter(p => p.dia === d).length));
  const choques = chocan.filter(({ t }) => diasVista.includes(t.dia));

  // Entrenamientos de la semana: reservas de un equipo en un campo (ni vestuarios ni salas ni partidos).
  const sesiones: Sesion[] = reservas.filter(r => r.equipo_id && !/partido|amistoso|torneo/i.test(r.titulo)
    && !/vestuario|sala|fisio/i.test(espacios.find(e => e.id === r.espacio_id)?.label ?? '')).map(r => ({
    id: r.id, equipo: r.equipo_id!, dia: enMadrid(r.inicio).dia, desde: enMadrid(r.inicio).min, hasta: enMadrid(r.fin).min,
    lugar: r.fraccion === 'completo' ? 'Campo entero' : FRACCION[r.fraccion],
  }));
  const categoriasVista = CATEGORIAS.filter(c => [...aqui.map(r => porId.get(r.equipo_id ?? '')), ...enRejilla.map(p => porSlug.get(p.slug))].some(e => e && categoriaDe(e.categoria).id === c.id));
  const abrir = (id: string) => {
    if (id.startsWith('p:')) { const p = partidos.find(x => `p:${x.id}` === id); if (p) window.open(p.url, '_blank', 'noopener'); return; }
    const r = reservas.find(x => x.id === id);
    if (r) setEdicion(r);
  };

  const mover = async (id: string, inicio: string, fin: string) => {
    const antes = reservas;
    setReservas(reservas.map(r => r.id === id ? { ...r, inicio, fin } : r));
    const r = await guardarRecurso('espacio_reservas', { id, inicio, fin });
    if (!r.ok) { setReservas(antes); setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido mover.' }); }
    else setAviso({ tipo: 'ok', texto: 'Reserva movida.' });
  };

  const horas = [...reservas.flatMap(r => [enMadrid(r.inicio).min, enMadrid(r.fin).min]), ...tramosPartido.flatMap(t => [t.desde, t.hasta])];
  const desdeH = Math.min(9, ...horas.map(m => Math.floor(m / 60)));
  const hastaH = Math.max(22, ...horas.map(m => Math.ceil(m / 60)));
  const primeras = bloques.map(x => enMadrid(x.inicio).min);
  const enfoque = primeras.length ? Math.max(desdeH * 60, Math.min(...primeras) - 30) : 16 * 60;

  if (!espacios.length) return <p className={ui.empty}>No hay espacios dados de alta.{editable && ' Crea el primero más abajo.'}</p>;

  return <div className={styles.vista}>
    <div className={styles.barra}>
      <div className={ui.actions}>
        <button className={`${ui.btnSec} ${ui.small}`} onClick={() => irA(diaMadrid())}>Hoy</button>
        <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => irA(sumarDias(movil ? dia : lunes, -paso))} aria-label={movil ? 'Día anterior' : 'Semana anterior'}><ChevronLeft size={18} /></button>
        <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => irA(sumarDias(movil ? dia : lunes, paso))} aria-label={movil ? 'Día siguiente' : 'Semana siguiente'}><ChevronRight size={18} /></button>
        <SelectorFecha valor={movil ? dia : diaSel} etiqueta={movil ? etiquetaLarga(dia) : etiquetaRango(dias[0]!, dias[6]!)} onElegir={irA} rango={{ desde: diasVista[0]!, hasta: diasVista[diasVista.length - 1]! }} />
        {cargando && <span className={styles.cargando} aria-label="Cargando" />}
      </div>
      {editable && <button className={`${ui.btn} ${ui.small}`} onClick={() => setEdicion({ nueva: { dia: diaMadrid() >= dias[0]! && diaMadrid() <= dias[6]! ? diaMadrid() : dias[0]!, min: 18 * 60, fraccion: 'completo' } })}>
        <Plus size={16} aria-hidden />Nueva reserva</button>}
    </div>

    <div className={ui.chips} role="group" aria-label="Espacio">
      {espacios.map(e => <button key={e.id} className={ui.chip} aria-pressed={e.id === espacio} onClick={() => setEspacio(e.id)}>{e.label}</button>)}
    </div>

    {(categoriasVista.length > 0 || hayPartidos) && <p className={styles.leyenda}>
      {categoriasVista.map(c => <span key={c.id} style={tinte(c.color)}><i />{c.nombre}</span>)}
      {hayPartidos && <span><i data-partido />Partido en casa</span>}
    </p>}
    {choques.length > 0 && <p className={ui.alert} role="status"><TriangleAlert size={17} aria-hidden /><span>{choques.length === 1 ? 'Una reserva coincide' : `${choques.length} reservas coinciden`} con un partido en casa: {choques.map(({ r, t }) => `${tituloReserva(r.titulo, porId.get(r.equipo_id ?? '')?.nombre)} (${etiquetaLarga(t.dia)}, ${hhmm(t.desde)})`).join('; ')}.</span></p>}

    {movil && <div className={styles.dias} role="group" aria-label="Día de la semana">
      {dias.map(d => <button key={d} aria-pressed={d === dia} onClick={() => setDiaSel(d)}>
        <span>{new Intl.DateTimeFormat('es-ES', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))}</span>
        <strong>{Number(d.slice(8))}</strong>
      </button>)}
    </div>}

    <Semana dias={diasVista} desde={desdeH} hasta={hastaH} bloques={bloques} px={1.1} reserva={editable ? 48 : 16} claro comprimir
      sinHora={filasSinHora ? { etiqueta: 'Hora por fijar', alto: filasSinHora * 43 + 9, dias: Object.fromEntries(diasVista.map(d => [d, sinHora.filter(p => p.dia === d).map(p =>
        <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className={styles.porFijar} style={tinte(colorDe(p.slug))} title={`${p.equipo} – ${p.rival}`}>
          <b>{p.equipo}{p.marcador ? ` · ${p.marcador}` : p.desde !== null ? ` · ${hhmm(p.desde)}` : ''}</b>
          <small>{p.rival} · {campoPorConfirmar(p.campo) ? 'campo sin confirmar' : p.campo}</small></a>)])) } : undefined}
      onMover={editable ? mover : undefined}
      onCrear={editable ? (dia, min) => setEdicion({ nueva: { dia, min, fraccion: 'completo' } }) : undefined}
      onAbrir={abrir} enfoque={enfoque}
      etiquetaVacio={!bloques.length && !filasSinHora && !cargando ? `${esp?.label ?? 'Este espacio'} está libre ${movil ? 'este día' : 'toda la semana'}.` : undefined} />

    {editable && <p className={ui.help}>Pulsa un hueco para reservar, arrastra una reserva para moverla o tira de su borde inferior para cambiar la hora de fin.</p>}

    <QuienEntrena equipos={equipos} sesiones={sesiones} partidos={semana} dias={dias} onAbrir={abrir} />

    {aviso && <p className={`${styles.toast} ${aviso.tipo === 'error' ? ui.alert : ui.success}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}

    {edicion && <ReservaDrawer edicion={edicion} espacios={espacios} equipos={equipos.map(e => ({ id: e.id, label: e.nombre }))} espacioActual={espacio} editable={editable}
      cerrar={() => setEdicion(null)}
      hecho={texto => { setEdicion(null); setAviso({ tipo: 'ok', texto }); recargar(lunes); }} />}
  </div>;
}

function ReservaDrawer({ edicion, espacios, equipos, espacioActual, editable, cerrar, hecho }: {
  edicion: Reserva | { nueva: { dia: string; min: number; fraccion: Reserva['fraccion'] } };
  espacios: Opcion[]; equipos: Opcion[]; espacioActual: string; editable: boolean;
  cerrar: () => void; hecho: (texto: string) => void;
}) {
  const reserva = 'nueva' in edicion ? null : edicion;
  const nueva = 'nueva' in edicion ? edicion.nueva : null;
  const ini = reserva ? enMadrid(reserva.inicio) : { dia: nueva!.dia, min: nueva!.min };
  const fin = reserva ? enMadrid(reserva.fin).min : nueva!.min + 90;
  const [espacio, setEspacio] = useState(reserva?.espacio_id ?? espacioActual);
  const [equipo, setEquipo] = useState(reserva?.equipo_id ?? '');
  const [titulo, setTitulo] = useState(reserva?.titulo ?? '');
  const [fraccion, setFraccion] = useState<Reserva['fraccion']>(reserva?.fraccion ?? 'completo');
  const [dia, setDia] = useState(ini.dia);
  const [desde, setDesde] = useState(hhmm(ini.min));
  const [hasta, setHasta] = useState(hhmm(Math.min(fin, 24 * 60 - 1)));
  const [notas, setNotas] = useState(reserva?.notas ?? '');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState('');
  const [borrar, setBorrar] = useState(false);
  const [pendiente, empezar] = useTransition();
  const divisible = Boolean(espacios.find(e => e.id === espacio)?.divisible);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cerrar]);

  const guardar = () => {
    const tit = titulo.trim() || equipos.find(e => e.id === equipo)?.label || '';
    if (!tit) return setError('Elige un equipo o escribe un título.');
    if (aMinutos(hasta) <= aMinutos(desde)) return setError('La hora de fin debe ser posterior a la de inicio.');
    empezar(async () => {
      const datos = {
        espacio_id: espacio, equipo_id: equipo || null, titulo: tit, fraccion: divisible ? fraccion : 'completo',
        inicio: aIso(dia, aMinutos(desde)), fin: aIso(dia, aMinutos(hasta)), notas: notas.trim() || null,
      };
      const r = await guardarRecurso<Reserva>('espacio_reservas', reserva ? { id: reserva.id, ...datos } : datos);
      if (!r.ok) return setError(r.error ?? 'No se ha podido guardar.');
      const id = reserva?.id ?? r.data?.id;
      if (repetir && id) {
        const rep = await accion<{ creadas: number; saltadas: string[] }>('retuerto_instalaciones_repetir', { p_reserva_id: id, p_hasta: repetir });
        if (!rep.ok) return setError(`Reserva guardada, pero no se ha podido repetir: ${rep.error}`);
        const s = rep.data?.saltadas ?? [];
        return hecho(`Reserva guardada y repetida ${rep.data?.creadas ?? 0} semanas.${s.length ? ` Ocupado (no creada): ${s.map(d => fmtFecha(d)).join(', ')}.` : ''}`);
      }
      hecho(reserva ? 'Reserva guardada.' : 'Reserva creada.');
    });
  };
  const eliminar = () => empezar(async () => {
    const r = await borrarRecurso('espacio_reservas', reserva!.id);
    if (!r.ok) return setError(r.error ?? 'No se ha podido borrar.');
    hecho('Reserva borrada.');
  });

  const titDrawer = reserva ? (editable ? 'Reserva' : reserva.titulo) : 'Nueva reserva';
  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titDrawer} onSubmit={e => { e.preventDefault(); guardar(); }}>
      <div className={ui.drawerHead}>
        <h2>{titDrawer}</h2>
        <button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button>
      </div>
      <div className={ui.drawerBody}>
        {!editable && reserva && <dl className={styles.ficha}>
          <dt>Espacio</dt><dd>{espacios.find(e => e.id === reserva.espacio_id)?.label}{reserva.fraccion !== 'completo' && ` · ${FRACCION[reserva.fraccion]}`}</dd>
          <dt>Cuándo</dt><dd>{fmtFecha(reserva.inicio)}, {hhmm(enMadrid(reserva.inicio).min)}–{hhmm(enMadrid(reserva.fin).min)}</dd>
          {reserva.equipo_id && <><dt>Equipo</dt><dd>{equipos.find(e => e.id === reserva.equipo_id)?.label}</dd></>}
          {reserva.notas && <><dt>Notas</dt><dd>{reserva.notas}</dd></>}
        </dl>}
        {!editable && <p className={ui.help}>Solo coordinación puede cambiar las reservas.</p>}
        {editable && <div className={ui.form}>
          <label className={ui.field}>
            <span className={ui.label}>Espacio</span>
            <select className={ui.select} value={espacio} onChange={e => setEspacio(e.target.value)}>
              {espacios.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
          </label>
          {divisible && <label className={ui.field}>
            <span className={ui.label}>Parte</span>
            <select className={ui.select} value={fraccion} onChange={e => setFraccion(e.target.value as Reserva['fraccion'])}>
              {Object.entries(FRACCION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>}
          <label className={ui.field}>
            <span className={ui.label}>Equipo</span>
            <select className={ui.select} value={equipo} onChange={e => setEquipo(e.target.value)}>
              <option value="">Ninguno</option>
              {equipos.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
          </label>
          <label className={ui.field}>
            <span className={ui.label}>Título</span>
            <input className={ui.input} value={titulo} onChange={e => setTitulo(e.target.value)} placeholder={equipos.find(e => e.id === equipo)?.label ?? 'P. ej. Partido amistoso'} />
          </label>
          <label className={ui.field}>
            <span className={ui.label}>Día</span>
            <input className={ui.input} type="date" value={dia} onChange={e => setDia(e.target.value)} required />
          </label>
          <div className={styles.dosCampos}>
            <label className={ui.field}><span className={ui.label}>Desde</span>
              <input className={ui.input} type="time" step={300} value={desde} onChange={e => setDesde(e.target.value)} required /></label>
            <label className={ui.field}><span className={ui.label}>Hasta</span>
              <input className={ui.input} type="time" step={300} value={hasta} onChange={e => setHasta(e.target.value)} required /></label>
          </div>
          <label className={`${ui.field} ${ui.fieldWide}`}>
            <span className={ui.label}>Notas</span>
            <textarea className={ui.textarea} value={notas} onChange={e => setNotas(e.target.value)} rows={2} />
          </label>
          <label className={`${ui.field} ${ui.fieldWide}`}>
            <span className={ui.label}>Repetir cada semana hasta</span>
            <input className={ui.input} type="date" value={repetir} min={sumarDias(dia, 7)} max={sumarDias(dia, 366)} onChange={e => setRepetir(e.target.value)} />
            <span className={ui.help}>Opcional. Crea la misma reserva cada semana; las semanas en las que el espacio esté ocupado se saltan.</span>
          </label>
        </div>}
        {error && <p className={ui.alert} role="alert">{error}</p>}
      </div>
      <div className={ui.drawerFoot}>
        <span>{editable && reserva && (borrar
          ? <span className={ui.actions}><button type="button" className={`${ui.btnDanger} ${ui.small}`} disabled={pendiente} onClick={eliminar}>Sí, borrar</button>
            <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setBorrar(false)}>No</button></span>
          : <button type="button" className={`${ui.btnDanger} ${ui.small}`} onClick={() => setBorrar(true)}>Borrar</button>)}</span>
        <span className={ui.actions}>
          <button type="button" className={ui.btnSec} onClick={cerrar}>Cerrar</button>
          {editable && <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : reserva ? 'Guardar' : 'Reservar'}</button>}
        </span>
      </div>
    </form>
  </div>;
}
