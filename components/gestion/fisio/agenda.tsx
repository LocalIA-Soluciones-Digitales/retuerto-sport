'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight, CircleAlert, Globe, Phone, Plus, X } from 'lucide-react';
import { accion, guardarRecurso } from '@/lib/gestion/acciones';
import { aIso, aMinutos, diaIso, diasSemana, duracion, enMadrid, etiquetaLarga, etiquetaRango, hhmm } from '@/lib/gestion/calendario';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, fechaHora, lunesDe, sumarDias } from '@/lib/gestion/formato';
import { etiquetaMes, rejillaMes, SelectorFecha, sumarMeses, useMovil } from '../calendario/mini-calendario';
import { Semana, type BloqueCal, type Fondo } from '../calendario/semana';
import ui from '../ui.module.css';
import { citasPorDia, ocupacionDia, sumar, type Ocupacion } from './metricas';
import { ESTADOS_CITA, type Agenda, type Cita, type EstadoCita } from './tipos';
import { ListaCitas, PanelDia, Resumen, VistaMes } from './vistas';
import styles from './agenda.module.css';

interface Props {
  inicial: Agenda;
  desdeInicial: string;
  jugadores: Opcion[];
  /** Solo fisioterapia mueve, crea y edita citas. */
  editable: boolean;
  miStaffId: string | null;
}

type Vista = 'mes' | 'semana' | 'dia';
type Edicion = { cita: Cita } | { nueva: { inicio: string; staff_id: string } };

const ESTADO_TONO: Record<EstadoCita, string> = { pendiente: ui.aviso!, confirmada: ui.ok!, realizada: ui.info!, cancelada: ui.neutro!, no_presentado: ui.error! };
const VISTAS: [Vista, string][] = [['mes', 'Mes'], ['semana', 'Semana'], ['dia', 'Día']];


export function AgendaFisio({ inicial, desdeInicial, jugadores, editable, miStaffId }: Props) {
  const [vista, setVista] = useState<Vista>('semana');
  const [ancla, setAncla] = useState(diaMadrid());
  const [datos, setDatos] = useState(inicial);
  const [fisio, setFisio] = useState<string>(() => inicial.fisios.some(f => f.id === miStaffId) ? miStaffId! : 'todos');
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'ok'; texto: string } | null>(null);
  const [cargando, empezar] = useTransition();
  const movil = useMovil();

  // En el móvil se abre en la vista de día.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 760px)').matches) return;
    const id = requestAnimationFrame(() => setVista('dia'));
    return () => cancelAnimationFrame(id);
  }, []);

  const semana = useMemo(() => diasSemana(lunesDe(ancla)), [ancla]);
  const rejilla = useMemo(() => rejillaMes(ancla), [ancla]);
  // Días que se pintan y días que se cargan (el día carga su semana: cambiar de día no recarga).
  const dias = vista === 'mes' ? rejilla : vista === 'semana' ? semana : [ancla];
  const carga = vista === 'mes' ? rejilla : semana;
  const rango = { desde: carga[0]!, hasta: carga[carga.length - 1]! };

  const recargar = useCallback((desde: string, hasta: string) => empezar(async () => {
    const r = await accion<Agenda>('retuerto_fisio_agenda', { p_desde: desde, p_hasta: hasta });
    if (r.ok && r.data) setDatos(r.data);
    else setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido cargar la agenda.' });
  }), []);

  // La semana actual ya viene del servidor.
  const cargado = useRef(`${desdeInicial}|${sumarDias(desdeInicial, 6)}`);
  useEffect(() => {
    const clave = `${rango.desde}|${rango.hasta}`;
    if (cargado.current === clave) return;
    cargado.current = clave;
    recargar(rango.desde, rango.hasta);
  }, [rango.desde, rango.hasta, recargar]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  const visibles = fisio === 'todos' ? datos.fisios : datos.fisios.filter(f => f.id === fisio);
  const idsVisibles = useMemo(() => new Set(visibles.map(f => f.id)), [visibles]);
  const citasVis = useMemo(() => datos.citas.filter(c => idsVisibles.has(c.staff_id)), [datos.citas, idsVisibles]);
  const bloqueosVis = useMemo(() => datos.bloqueos.filter(b => idsVisibles.has(b.staff_id)), [datos.bloqueos, idsVisibles]);
  const porDia = useMemo(() => citasPorDia(citasVis), [citasVis]);
  const ocupacion = useMemo(() => new Map<string, Ocupacion>(carga.map(d => [d, ocupacionDia(d, datos, idsVisibles)])), [carga, datos, idsVisibles]);
  const marcas = useMemo(() => Object.fromEntries([...porDia].map(([d, cs]) => [d, cs.length])), [porDia]);

  // Periodo del resumen: el mes (solo sus días), la semana o el día.
  const periodo = vista === 'mes' ? rejilla.filter(d => d.slice(0, 7) === ancla.slice(0, 7)) : dias;
  const total = sumar(periodo.map(d => ocupacion.get(d) ?? ocupacionDia(d, datos, idsVisibles)));
  const citasPeriodo = citasVis.filter(c => periodo.includes(enMadrid(c.inicio).dia));
  const nombrePeriodo = vista === 'mes' ? etiquetaMes(ancla) : vista === 'semana' ? 'esta semana' : 'este día';

  const carril = (staff: string) => {
    const i = visibles.findIndex(f => f.id === staff);
    return visibles.length > 1 && i >= 0 ? { x: i / visibles.length, ancho: 1 / visibles.length } : {};
  };
  const nombreFisio = (id: string) => datos.fisios.find(f => f.id === id)?.nombre ?? '';

  const bloques: BloqueCal[] = [
    ...bloqueosVis.map(b => ({
      id: `b-${b.id}`, inicio: b.inicio, fin: b.fin, rayado: true, color: b.equipo ? '#1f6feb' : '#6b7280',
      titulo: b.equipo ? `Reservado: ${b.equipo}` : b.motivo || 'No disponible', detalle: b.equipo ? b.motivo ?? undefined : undefined, ...carril(b.staff_id),
    })),
    ...citasVis.map(c => ({
      id: c.id, inicio: c.inicio, fin: c.fin, color: c.color,
      titulo: c.titulo ?? 'Cita',
      detalle: [c.tipo, c.equipo, visibles.length > 1 ? nombreFisio(c.staff_id) : null].filter(Boolean).join(' · '),
      marca: c.estado === 'pendiente' ? 'Pendiente' : c.estado === 'no_presentado' ? 'No vino' : c.estado === 'realizada' ? 'Hecha' : c.origen === 'portal' ? 'Web' : undefined,
      destacado: c.estado === 'pendiente',
      atenuado: c.estado === 'realizada' || c.estado === 'no_presentado',
      movible: editable && (c.estado === 'pendiente' || c.estado === 'confirmada'),
      ...carril(c.staff_id),
    })),
  ];

  const fondos: Fondo[] = dias.flatMap(d => datos.horario
    .filter(h => h.dia_semana === diaIso(d) && idsVisibles.has(h.staff_id))
    .map(h => ({ dia: d, desde: aMinutos(h.desde), hasta: aMinutos(h.hasta) })));

  // Horas visibles: de 8 a 22, ampliando si hay citas o franjas fuera.
  const minutos = [...fondos.flatMap(f => [f.desde, f.hasta]), ...datos.citas.flatMap(c => [enMadrid(c.inicio).min, enMadrid(c.fin).min])];
  const desdeH = Math.min(8, ...minutos.map(m => Math.floor(m / 60)));
  const hastaH = Math.max(22, ...minutos.map(m => Math.ceil(m / 60)));
  // Desplazar al principio de la jornada: primera cita visible o, si no hay, primera franja de horario.
  const inicios = bloques.filter(x => !x.rayado && dias.includes(enMadrid(x.inicio).dia)).map(x => enMadrid(x.inicio).min);
  const base = inicios.length ? Math.min(...inicios) : fondos.length ? Math.min(...fondos.map(f => f.desde)) : 9 * 60 + 30;
  const enfoque = Math.max(desdeH * 60, base - 30);

  const mover = async (id: string, inicio: string, fin: string) => {
    const antes = datos;
    setDatos({ ...datos, citas: datos.citas.map(c => c.id === id ? { ...c, inicio, fin } : c) });
    const r = await guardarRecurso('fisio_citas', { id, inicio, fin });
    if (!r.ok) {
      setDatos(antes);
      setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido mover la cita.' });
    } else {
      const previa = antes.citas.find(c => c.id === id);
      setAviso({ tipo: 'ok', texto: previa?.inicio === inicio ? `Cita alargada hasta las ${hhmm(enMadrid(fin).min)}.` : `Cita movida a ${fechaHora(inicio)}.` });
      recargar(rango.desde, rango.hasta);
    }
  };

  const abrir = (id: string) => {
    const cita = datos.citas.find(c => c.id === id);
    if (cita) setEdicion({ cita });
  };
  const crear = (dia: string, min: number) => {
    if (!editable) return;
    const staff = fisio !== 'todos' ? fisio : datos.fisios.some(f => f.id === miStaffId) ? miStaffId! : datos.fisios[0]?.id;
    if (!staff) return setAviso({ tipo: 'error', texto: 'No hay ningún fisio dado de alta.' });
    setEdicion({ nueva: { inicio: aIso(dia, min), staff_id: staff } });
  };
  // Hora por defecto de una cita nueva: el primer hueco del horario de ese día, o las 17:00.
  const horaNueva = (dia: string) => {
    const f = datos.horario.filter(h => h.dia_semana === diaIso(dia) && idsVisibles.has(h.staff_id)).map(h => aMinutos(h.desde));
    return f.length ? Math.min(...f) : 17 * 60;
  };

  const anterior = () => setAncla(vista === 'mes' ? sumarMeses(ancla, -1) : sumarDias(ancla, vista === 'semana' ? -7 : -1));
  const siguiente = () => setAncla(vista === 'mes' ? sumarMeses(ancla, 1) : sumarDias(ancla, vista === 'semana' ? 7 : 1));
  const etiqueta = vista === 'mes' ? etiquetaMes(ancla) : vista === 'semana' ? etiquetaRango(semana[0]!, semana[6]!) : etiquetaLarga(ancla);
  const nombreVista = { mes: 'Mes', semana: 'Semana', dia: 'Día' }[vista];
  const pendientes = datos.citas.filter(c => c.estado === 'pendiente' && new Date(c.fin) > new Date()).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const abrirDia = (d: string) => { setAncla(d); setVista('dia'); };
  const vacio = !citasVis.length && !cargando ? (editable ? 'Sin citas. Pulsa un hueco para añadir una.' : 'Sin citas.') : undefined;

  const listaDia = (d: string) => <ListaCitas dias={[d]} porDia={porDia} bloqueos={bloqueosVis.filter(b => enMadrid(b.inicio).dia === d)}
    nombreFisio={nombreFisio} multi={visibles.length > 1} onAbrir={abrir} />;

  return <div className={styles.agenda}>
    <div className={styles.barra}>
      <div className={styles.nav}>
        <button className={`${ui.btnSec} ${ui.small}`} onClick={() => setAncla(diaMadrid())}>Hoy</button>
        <span className={styles.flechas}>
          <button className={`${ui.btnGhost} ${ui.small}`} onClick={anterior} aria-label={`${nombreVista} anterior`}><ChevronLeft size={18} /></button>
          <button className={`${ui.btnGhost} ${ui.small}`} onClick={siguiente} aria-label={`${nombreVista} siguiente`}><ChevronRight size={18} /></button>
        </span>
        <SelectorFecha valor={ancla} etiqueta={etiqueta} onElegir={setAncla} marcas={marcas} rango={{ desde: dias[0]!, hasta: dias[dias.length - 1]! }} />
        {cargando && <span className={styles.cargando} aria-label="Cargando" />}
      </div>
      <div className={styles.acciones}>
        <div className={styles.segmento} role="group" aria-label="Vista">
          {VISTAS.map(([v, l]) => <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{l}</button>)}
        </div>
        {editable && <button className={`${ui.btn} ${ui.small}`} onClick={() => crear(vista === 'semana' && !semana.includes(diaMadrid()) ? semana[0]! : vista === 'semana' ? diaMadrid() : ancla, horaNueva(ancla))}><Plus size={16} aria-hidden />Nueva cita</button>}
      </div>
    </div>

    {datos.fisios.length > 1 && <div className={ui.chips} role="group" aria-label="Fisio">
      <button className={ui.chip} aria-pressed={fisio === 'todos'} onClick={() => setFisio('todos')}>Todos</button>
      {datos.fisios.map(f => <button key={f.id} className={ui.chip} aria-pressed={fisio === f.id} onClick={() => setFisio(f.id)}>{f.nombre}</button>)}
    </div>}

    <Resumen total={total} tipos={datos.tipos} citas={citasPeriodo} periodo={nombrePeriodo} />

    {vista === 'dia' && <div className={styles.dias} role="group" aria-label="Día de la semana">
      {semana.map(d => <button key={d} aria-pressed={d === ancla} data-hoy={d === diaMadrid() || undefined} onClick={() => setAncla(d)}>
        <span>{new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))}</span>
        <strong>{Number(d.slice(8))}</strong>
        <i aria-hidden>{(porDia.get(d)?.length ?? 0) > 0 ? porDia.get(d)!.length : ''}</i>
      </button>)}
    </div>}

    {!datos.clinico && <p className={ui.notice}><CircleAlert size={17} aria-hidden />Ves la ocupación de la agenda. El motivo de cada cita y los datos de contacto solo los ve fisioterapia.</p>}

    {vista === 'mes' ? <div className={styles.conPanel}>
      <VistaMes dias={rejilla} mes={ancla} seleccionado={ancla} porDia={porDia} ocupacion={ocupacion}
        onElegir={setAncla} onAbrirDia={abrirDia} onAbrirCita={abrir} />
      <PanelDia dia={ancla} acciones={<>
        <button className={`${ui.btnSec} ${ui.small}`} onClick={() => abrirDia(ancla)}>Ver el día</button>
        {editable && <button className={`${ui.btn} ${ui.small}`} onClick={() => crear(ancla, horaNueva(ancla))}><Plus size={15} aria-hidden />Cita</button>}
      </>}>{listaDia(ancla)}</PanelDia>
    </div>
    : vista === 'semana' && movil ? <ListaCitas dias={semana} porDia={porDia} bloqueos={bloqueosVis} nombreFisio={nombreFisio} multi={visibles.length > 1} onAbrir={abrir} />
    : vista === 'semana' ? <Semana dias={dias} desde={desdeH} hasta={hastaH} bloques={bloques} fondos={fondos.length ? fondos : undefined}
        onMover={editable ? mover : undefined} onCrear={editable ? crear : undefined} onAbrir={abrir} enfoque={enfoque}
        anchoDia={visibles.length > 1 ? 72 * visibles.length : undefined} etiquetaVacio={vacio} />
    : <div className={styles.conPanel}>
      <Semana dias={dias} desde={desdeH} hasta={hastaH} bloques={bloques} fondos={fondos.length ? fondos : undefined}
        onMover={editable ? mover : undefined} onCrear={editable ? crear : undefined} onAbrir={abrir} enfoque={enfoque} etiquetaVacio={vacio} />
      {!movil && <PanelDia dia={ancla}>{listaDia(ancla)}</PanelDia>}
    </div>}

    <div className={styles.leyenda}>
      <span><i className={styles.muestraLibre} />Horario de atención</span>
      <span><i className={styles.muestraBloqueo} />Bloqueado o reservado</span>
      <span><i className={styles.muestraPendiente} />Por confirmar</span>
      {editable && vista !== 'mes' && !(vista === 'semana' && movil) && <span className={ui.muted}>Arrastra una cita para moverla; tira del borde inferior para alargarla.</span>}
      {vista === 'mes' && <span className={ui.muted}>La barra de cada día es la ocupación de su horario. Doble clic abre el día.</span>}
    </div>

    {editable && pendientes.length > 0 && <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Pendientes de confirmar <small>{pendientes.length}</small></h2>
      <ul className={ui.list}>{pendientes.map(c => <li key={c.id} className={ui.listItem}>
        <div><p className={ui.listTitle}>{c.titulo} · {fechaHora(c.inicio)}</p><p className={ui.listMeta}>{[c.tipo, c.equipo, c.motivo].filter(Boolean).join(' · ')}</p></div>
        <span className={ui.actions}>
          <button className={`${ui.btnSec} ${ui.small}`} onClick={() => setEdicion({ cita: c })}>Ver</button>
          <button className={`${ui.btn} ${ui.small}`} onClick={async () => {
            const r = await guardarRecurso('fisio_citas', { id: c.id, estado: 'confirmada' });
            setAviso(r.ok ? { tipo: 'ok', texto: 'Cita confirmada. La familia recibe el aviso.' } : { tipo: 'error', texto: r.error ?? 'Error' });
            recargar(rango.desde, rango.hasta);
          }}>Confirmar</button>
        </span>
      </li>)}</ul>
    </section>}

    {aviso && <p className={`${styles.toast} ${aviso.tipo === 'error' ? ui.alert : ui.success}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}

    {edicion && <CitaDrawer edicion={edicion} datos={datos} jugadores={jugadores} editable={editable}
      cerrar={() => setEdicion(null)}
      hecho={texto => { setEdicion(null); setAviso({ tipo: 'ok', texto }); recargar(rango.desde, rango.hasta); }} />}
  </div>;
}

const DURACIONES = [15, 20, 30, 45, 60, 75, 90, 120];

function CitaDrawer({ edicion, datos, jugadores, editable, cerrar, hecho }: {
  edicion: Edicion; datos: Agenda; jugadores: Opcion[]; editable: boolean; cerrar: () => void; hecho: (texto: string) => void;
}) {
  const cita = 'cita' in edicion ? edicion.cita : null;
  const base = cita ? { inicio: cita.inicio, staff_id: cita.staff_id } : (edicion as { nueva: { inicio: string; staff_id: string } }).nueva;
  const tipoDefecto = datos.tipos[0];
  const ini = enMadrid(base.inicio);
  const [jugador, setJugador] = useState(cita?.jugador_id ?? '');
  const [titulo, setTitulo] = useState(cita && !cita.jugador_id ? cita.titulo ?? '' : '');
  const [tipo, setTipo] = useState(cita?.tipo_id ?? tipoDefecto?.id ?? '');
  const [staff, setStaff] = useState(base.staff_id);
  const [fecha, setFecha] = useState(ini.dia);
  const [hora, setHora] = useState(hhmm(ini.min));
  const [minutos, setMinutos] = useState(cita ? duracion(cita.inicio, cita.fin) : tipoDefecto?.minutos ?? 30);
  const [estado, setEstado] = useState<EstadoCita>(cita?.estado ?? 'confirmada');
  const [motivo, setMotivo] = useState(cita?.motivo ?? '');
  const [error, setError] = useState('');
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [pendiente, empezar] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cerrar]);

  const guardar = (extra: Record<string, unknown> = {}, texto?: string) => {
    if (!jugador && !titulo.trim()) return setError('Elige un jugador o escribe un título.');
    if (!/^\d{2}:\d{2}$/.test(hora) || !fecha) return setError('Revisa la fecha y la hora.');
    const inicio = aIso(fecha, aMinutos(hora));
    const fin = aIso(fecha, aMinutos(hora) + Number(minutos));
    empezar(async () => {
      const datosCita: Record<string, unknown> = {
        staff_id: staff, jugador_id: jugador || null, titulo: jugador ? null : titulo.trim(), tipo_id: tipo || null,
        inicio, fin, estado, motivo: motivo.trim() || null, ...extra,
      };
      const r = await guardarRecurso('fisio_citas', cita ? { id: cita.id, ...datosCita } : datosCita);
      if (!r.ok) return setError(r.error ?? 'No se ha podido guardar.');
      hecho(texto ?? (cita ? 'Cita guardada.' : 'Cita creada.'));
    });
  };
  const cambiarEstado = (nuevo: EstadoCita, texto: string) => empezar(async () => {
    const r = await guardarRecurso('fisio_citas', { id: cita!.id, estado: nuevo });
    if (!r.ok) return setError(r.error ?? 'No se ha podido cambiar el estado.');
    hecho(texto);
  });

  const grupos = [...new Set(jugadores.map(j => j.grupo ?? 'Sin equipo'))];
  const titulo2 = cita ? (editable ? 'Cita' : 'Cita (solo lectura)') : 'Nueva cita';

  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titulo2} onSubmit={e => { e.preventDefault(); guardar(); }}>
      <div className={ui.drawerHead}>
        <h2>{titulo2}</h2>
        <button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button>
      </div>
      <div className={ui.drawerBody}>
        {cita && <div className={styles.resumen}>
          <p className={styles.resumenTitulo}>{cita.titulo}</p>
          <p className={ui.muted}><CalendarClock size={15} aria-hidden /> {fechaHora(cita.inicio)} – {hhmm(enMadrid(cita.fin).min)} · {cita.tipo ?? 'Sin tipo'}</p>
          <div className={ui.chips}>
            <span className={`${ui.badge} ${ESTADO_TONO[cita.estado]}`}>{ESTADOS_CITA[cita.estado]}</span>
            {cita.equipo && <span className={ui.badge}>{cita.equipo}</span>}
            {cita.origen === 'portal' && <span className={`${ui.badge} ${ui.info}`}><Globe size={12} aria-hidden />Pedida por la familia</span>}
            {cita.estado_medico && cita.estado_medico !== 'apto' && <span className={`${ui.badge} ${ui.error}`}>{cita.estado_medico === 'lesionado' ? 'Lesionado' : 'En recuperación'}</span>}
          </div>
          {cita.telefono && <a className={styles.telefono} href={`tel:${cita.telefono.replace(/\s/g, '')}`}><Phone size={15} aria-hidden />{cita.telefono}</a>}
          {datos.clinico && cita.jugador_id && <Link className={`${ui.btnSec} ${ui.small}`} href={`/gestion/fisio/jugador/${cita.jugador_id}`}>Ficha clínica</Link>}
        </div>}

        {editable && cita && (cita.estado === 'pendiente' || cita.estado === 'confirmada') && <div className={ui.actions}>
          {cita.estado === 'pendiente' && <button type="button" className={`${ui.btn} ${ui.small}`} disabled={pendiente} onClick={() => cambiarEstado('confirmada', 'Cita confirmada. La familia recibe el aviso.')}>Confirmar</button>}
          <button type="button" className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => cambiarEstado('realizada', 'Cita marcada como realizada.')}>Realizada</button>
          <button type="button" className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => cambiarEstado('no_presentado', 'Marcada como no presentada.')}>No se presentó</button>
          {confirmarCancelar
            ? <><button type="button" className={`${ui.btnDanger} ${ui.small}`} disabled={pendiente} onClick={() => cambiarEstado('cancelada', 'Cita cancelada. La familia recibe el aviso.')}>Sí, cancelar</button>
              <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setConfirmarCancelar(false)}>No</button></>
            : <button type="button" className={`${ui.btnDanger} ${ui.small}`} onClick={() => setConfirmarCancelar(true)}>Cancelar cita</button>}
        </div>}

        {editable && <div className={ui.form}>
          <label className={`${ui.field} ${ui.fieldWide}`}>
            <span className={ui.label}>Jugador</span>
            <select className={ui.select} value={jugador} onChange={e => setJugador(e.target.value)}>
              <option value="">Otra (sin jugador)</option>
              {grupos.map(g => <optgroup key={g} label={g}>{jugadores.filter(j => (j.grupo ?? 'Sin equipo') === g).map(j => <option key={j.id} value={j.id}>{j.label}</option>)}</optgroup>)}
            </select>
          </label>
          {!jugador && <label className={`${ui.field} ${ui.fieldWide}`}>
            <span className={ui.label}>Título <em>*</em></span>
            <input className={ui.input} value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="P. ej. Revisiones primer equipo" />
          </label>}
          <label className={ui.field}>
            <span className={ui.label}>Tipo</span>
            <select className={ui.select} value={tipo} onChange={e => {
              setTipo(e.target.value);
              const t = datos.tipos.find(x => x.id === e.target.value);
              if (t && !cita) setMinutos(t.minutos);
            }}>
              <option value="">Sin tipo</option>
              {datos.tipos.map(t => <option key={t.id} value={t.id}>{t.nombre} ({t.minutos} min)</option>)}
            </select>
          </label>
          {datos.fisios.length > 1 && <label className={ui.field}>
            <span className={ui.label}>Fisio</span>
            <select className={ui.select} value={staff} onChange={e => setStaff(e.target.value)}>
              {datos.fisios.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </label>}
          <label className={ui.field}>
            <span className={ui.label}>Fecha</span>
            <input className={ui.input} type="date" value={fecha} onChange={e => setFecha(e.target.value)} required />
          </label>
          <label className={ui.field}>
            <span className={ui.label}>Hora</span>
            <input className={ui.input} type="time" step={300} value={hora} onChange={e => setHora(e.target.value)} required />
          </label>
          <label className={ui.field}>
            <span className={ui.label}>Duración</span>
            <select className={ui.select} value={minutos} onChange={e => setMinutos(Number(e.target.value))}>
              {[...new Set([...DURACIONES, minutos])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label className={ui.field}>
            <span className={ui.label}>Estado</span>
            <select className={ui.select} value={estado} onChange={e => setEstado(e.target.value as EstadoCita)}>
              {Object.entries(ESTADOS_CITA).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className={`${ui.field} ${ui.fieldWide}`}>
            <span className={ui.label}>Motivo</span>
            <textarea className={ui.textarea} value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={500} />
          </label>
        </div>}
        {!editable && cita && <p className={ui.help}>Solo fisioterapia puede cambiar las citas.</p>}
        {datos.clinico && cita?.motivo && !editable && <p>{cita.motivo}</p>}
        {error && <p className={ui.alert} role="alert">{error}</p>}
      </div>
      <div className={ui.drawerFoot}>
        <span />
        <span className={ui.actions}>
          <button type="button" className={ui.btnSec} onClick={cerrar}>{editable ? 'Cerrar' : 'Cerrar'}</button>
          {editable && <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : cita ? 'Guardar cambios' : 'Crear cita'}</button>}
        </span>
      </div>
    </form>
  </div>;
}
