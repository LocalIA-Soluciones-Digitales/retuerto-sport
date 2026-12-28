'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { Activity, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, HeartPulse, History, Info, ShieldCheck, Stethoscope, TriangleAlert, UserRound } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, euros, fechaCorta, hora, sumarDias, madridAIso } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './fisio.module.css';

interface Tipo { id: string; nombre: string; minutos: number; precio_centimos: number | null }
interface Hueco { staff_id: string; fisio: string; inicio: string; fin: string }
export interface EstadoJugador { id: string; activas: number; proxima: string | null; faltas: number }
interface Cita { id: string; inicio: string; fin: string; estado: string; jugador: string | null; tipo: string | null; fisio: string | null; motivo: string | null }

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const mes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
const mesCorto = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'Europe/Madrid' });
const diaCalendario = (d: string) => new Date(d + 'T12:00:00Z');

interface ReservaProps {
  jugadores: { id: string; nombre: string }[]; tipos: Tipo[]; diasMax: number;
  estados?: EstadoJugador[]; maxActivas?: number; faltasMax?: number; demo?: boolean;
}

/** Una misma agenda para el portal privado y su demostración. */
export function FisioPanel({ citas, horasCancelacion, vistaInicial = 'reservar', ...reserva }: ReservaProps & { citas: Cita[]; horasCancelacion: number; vistaInicial?: 'reservar' | 'citas' }) {
  const [tab, setTab] = useState<'reservar' | 'citas'>(vistaInicial);
  const [canceladasDemo, setCanceladasDemo] = useState<string[]>([]);
  // eslint-disable-next-line react-hooks/purity -- las próximas citas se cuentan según la hora actual
  const ahora = Date.now();
  const pendientes = citas.filter(c => Date.parse(c.inicio) >= ahora && c.estado !== 'cancelada' && !canceladasDemo.includes(c.id)).length;
  return <div className={styles.agenda}>
    <div className={styles.encabezado}>
      <div className={styles.iconoCabecera}><HeartPulse size={29} aria-hidden /></div>
      <div><h1>Fisioterapia</h1><p>Reserva, consulta y gestiona las citas de tus jugadores.</p></div>
    </div>
    <div className={styles.pestanas} role="group" aria-label="Agenda de fisioterapia">
      <button type="button" aria-pressed={tab === 'reservar'} aria-controls="fisio-reservar" onClick={() => setTab('reservar')}><CalendarCheck size={19} aria-hidden />Reservar cita</button>
      <button type="button" aria-pressed={tab === 'citas'} aria-controls="fisio-citas" onClick={() => setTab('citas')}><CalendarDays size={19} aria-hidden />Mis citas{pendientes > 0 && <span className={styles.contador}>{pendientes}</span>}</button>
    </div>
    <div id="fisio-reservar" className={styles.pestaPanel} hidden={tab !== 'reservar'}><ReservaFisio {...reserva} /></div>
    <div id="fisio-citas" className={styles.pestaPanel} hidden={tab !== 'citas'}><MisCitas citas={citas} horasCancelacion={horasCancelacion} demo={reserva.demo} onDemoCancel={id => setCanceladasDemo(prev => [...prev, id])} /></div>
  </div>;
}

/** Por qué este jugador no puede reservar ahora (o null si puede). */
export function bloqueoFisio(e: EstadoJugador | undefined, maxActivas: number, faltasMax: number, desdePortal = true): string | null {
  if (!e) return null;
  if (maxActivas > 0 && e.activas >= maxActivas) return `Ya tiene cita${e.proxima ? ` el ${fechaCorta(e.proxima)} a las ${hora(e.proxima)}` : ''}. Cuando pase podrá pedir otra.`;
  if (desdePortal && faltasMax > 0 && e.faltas >= faltasMax) return `Ha faltado a ${e.faltas} citas sin avisar. La próxima tiene que pedirla su entrenador.`;
  return null;
}

export function ReservaFisio({ jugadores, tipos, diasMax, estados = [], maxActivas = 0, faltasMax = 0, demo = false }: ReservaProps) {
  const router = useRouter();
  const hoy = diaMadrid();
  const dias = useMemo(() => Array.from({ length: diasMax + 1 }, (_, i) => sumarDias(hoy, i)), [hoy, diasMax]);
  const inicioPaso = jugadores.length === 1 && !bloqueoFisio(estados.find(e => e.id === jugadores[0]?.id), maxActivas, faltasMax) ? 1 : 0;
  const [paso, setPaso] = useState(inicioPaso);
  const [jugador, setJugador] = useState(jugadores.length === 1 ? jugadores[0]!.id : '');
  const [tipo, setTipo] = useState(tipos.length === 1 ? tipos[0]!.id : '');
  const [dia, setDia] = useState('');
  const [semana, setSemana] = useState(0);
  const diasSemana = dias.slice(semana * 7, semana * 7 + 7);
  // Las horas se guardan con la consulta que las pidió: si cambia jugador, tipo o día, dejan de valer.
  const [resultado, setResultado] = useState<{ clave: string; huecos: Hueco[] } | null>(null);
  const [seleccion, setSeleccion] = useState<Hueco | null>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState<{ titulo: string; detalle: string; hueco: Hueco; jugador: string; tipo: string } | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [cargando, empezarCarga] = useTransition();
  const [reservando, empezarReserva] = useTransition();
  const clave = jugador && tipo && dia ? `${jugador}|${tipo}|${dia}|${recarga}` : '';
  const huecos = clave && resultado?.clave === clave ? resultado.huecos : null;
  const elegido = seleccion && huecos?.some(h => h.inicio === seleccion.inicio && h.staff_id === seleccion.staff_id) ? seleccion : null;
  const setElegido = setSeleccion;

  useEffect(() => {
    if (!clave) return;
    let vigente = true;
    empezarCarga(async () => {
      if (demo) {
        const minutos = tipos.find(t => t.id === tipo)?.minutos ?? 30;
        const huecos = ['16:00', '16:30', '17:30', '18:00', '19:00'].map(h => { const inicio = madridAIso(dia + 'T' + h); return { staff_id: 'demo-fisio', fisio: 'Fisio de ejemplo', inicio, fin: new Date(new Date(inicio).getTime() + minutos * 60000).toISOString() }; });
        if (vigente) setResultado({ clave, huecos });
        return;
      }
      const r = await accion<Hueco[]>('retuerto_portal_huecos', { p_fecha: dia, p_tipo_id: tipo, p_jugador_id: jugador });
      if (!vigente) return;
      if (!r.ok) setError(r.error ?? 'No se han podido cargar las horas.');
      setResultado({ clave, huecos: r.ok ? r.data ?? [] : [] });
    });
    return () => { vigente = false; };
  }, [clave, jugador, tipo, dia, demo, tipos]);

  const porFisio = useMemo(() => {
    const m = new Map<string, Hueco[]>();
    for (const h of huecos ?? []) m.set(h.fisio, [...(m.get(h.fisio) ?? []), h]);
    return [...m.entries()];
  }, [huecos]);
  const tipoElegido = tipos.find(t => t.id === tipo);
  const bloqueo = jugador ? bloqueoFisio(estados.find(e => e.id === jugador), maxActivas, faltasMax) : null;

  const reservar = () => empezarReserva(async () => {
    if (!elegido || bloqueo) return;
    if (demo) { setHecho({ titulo: '¡Reserva simulada!', detalle: 'No se ha reservado ninguna cita real.', hueco: elegido, jugador: jugadores.find(j => j.id === jugador)?.nombre ?? '', tipo: tipoElegido?.nombre ?? '' }); setElegido(null); setResultado(null); setDia(''); setMotivo(''); return; }
    const r = await accion<{ estado: string }>('retuerto_portal_reservar_cita', {
      p_jugador_id: jugador, p_tipo_id: tipo, p_staff_id: elegido.staff_id, p_inicio: elegido.inicio, p_motivo: motivo.trim() || null,
    });
    // Si el hueco se ha ocupado mientras tanto, se vuelven a pedir las horas libres.
    if (!r.ok) { setError(r.error ?? 'No se ha podido reservar.'); setRecarga(n => n + 1); return; }
    setHecho({ titulo: r.data?.estado === 'confirmada' ? '¡Cita confirmada!' : 'Solicitud registrada', detalle: r.data?.estado === 'confirmada' ? 'Ya puedes consultarla en Mis citas.' : 'La fisioterapeuta debe confirmar la solicitud.', hueco: elegido, jugador: jugadores.find(j => j.id === jugador)?.nombre ?? '', tipo: tipoElegido?.nombre ?? '' });
    setElegido(null); setResultado(null); setDia(''); setMotivo('');
    router.refresh();
  });

  if (!tipos.length) return <p className={ui.empty}>Ahora mismo no se pueden pedir citas online. Llama al club.</p>;
  if (!jugadores.length) return <p className={ui.empty}>No hay jugadores en tu ficha.</p>;

  const pasos = ['Jugador', 'Tratamiento', 'Día y hora'];
  const nombreJugador = jugadores.find(j => j.id === jugador)?.nombre;
  const reiniciar = () => {
    setHecho(null); setError(''); setDia(''); setElegido(null); setSemana(0);
    setJugador(jugadores.length === 1 ? jugadores[0]!.id : '');
    setTipo(tipos.length === 1 ? tipos[0]!.id : '');
    setPaso(inicioPaso);
  };
  const avanzar = () => {
    if (bloqueo || (paso === 0 && !jugador) || (paso === 1 && !tipo)) return;
    setPaso(p => Math.min(2, p + 1));
  };
  const cambiarDia = (d: string) => { if (d === dia) return; setDia(d); setElegido(null); setHecho(null); setError(''); };
  const cambiarSemana = (n: number) => { setSemana(n); setDia(''); setElegido(null); setError(''); };
  const mesInicio = diasSemana[0] ? mes.format(diaCalendario(diasSemana[0])) : '';
  const mesFin = diasSemana.length ? mes.format(diaCalendario(diasSemana[diasSemana.length - 1])) : '';
  return <section className={styles.reserva} aria-labelledby="nueva-cita">
    <div className={styles.reservaHeader}>
      <div><h2 id="nueva-cita">Pedir cita</h2><p>{hecho ? 'Solicitud finalizada' : `Paso ${paso + 1} de 3`}</p></div>
      <CalendarCheck size={25} aria-hidden />
    </div>
    <ol className={styles.progreso} aria-label="Progreso de la reserva">
      {pasos.map((p, i) => <li key={p} data-completo={i < paso || !!hecho || undefined} aria-current={i === paso && !hecho ? 'step' : undefined}>
        <span>{i < paso || hecho ? <Check size={15} aria-hidden /> : i + 1}</span><strong>{p}</strong>
      </li>)}
    </ol>
    {hecho ? <div className={styles.exito}>
      <CircleCheck size={42} aria-hidden />
      <h3 role="status">{hecho.titulo}</h3>
      <p>{hecho.detalle}</p>
      <dl className={styles.exitoDetalles}>
        <div><UserRound size={20} aria-hidden /><dt>Jugador</dt><dd>{hecho.jugador}</dd></div>
        <div><Activity size={20} aria-hidden /><dt>Tratamiento</dt><dd>{hecho.tipo}</dd></div>
        <div><CalendarDays size={20} aria-hidden /><dt>Fecha</dt><dd>{fechaCorta(hecho.hueco.inicio)}</dd></div>
        <div><Clock size={20} aria-hidden /><dt>Hora</dt><dd>{hora(hecho.hueco.inicio)} – {hora(hecho.hueco.fin)}</dd></div>
        <div><Stethoscope size={20} aria-hidden /><dt>Profesional</dt><dd>{hecho.hueco.fisio}</dd></div>
      </dl>
      <button type="button" className={styles.confirmar} onClick={reiniciar}>Reservar otra cita</button>
    </div> : <>
    {paso > 0 && <div className={styles.selecciones}><span><UserRound size={16} aria-hidden />{nombreJugador}</span>{paso > 1 && <span><Activity size={16} aria-hidden />{tipoElegido?.nombre} · {tipoElegido?.minutos} min</span>}</div>}
    {paso > 0 && bloqueo && <p className={styles.bloqueo} role="status"><Info size={19} aria-hidden />{bloqueo}</p>}
    <div key={paso} className={styles.pasoContenido}>
    {paso === 0 && <div className={styles.grupo}>
      <h3>¿Para quién?</h3>
      <div className={styles.opciones} role="group" aria-label="Selecciona jugador">
        {jugadores.map(j => {
          const info = estados.find(e => e.id === j.id);
          const motivoBloqueo = bloqueoFisio(info, maxActivas, faltasMax);
          return <button key={j.id} type="button" className={styles.jugador} aria-pressed={jugador === j.id}
            onClick={() => { if (jugador === j.id) return; setJugador(j.id); setHecho(null); setDia(''); setMotivo(''); setElegido(null); setError(''); setSemana(0); }}>
            <span className={styles.avatar}><UserRound size={23} aria-hidden /></span>
            <span className={styles.opcionTexto}><strong>{j.nombre}</strong><small>{motivoBloqueo ? (info?.activas ? 'Ya tiene cita' : 'Por su entrenador') : 'Puede pedir cita'}</small></span>
            <span className={styles.radio}>{jugador === j.id && <Check size={14} aria-hidden />}</span>
          </button>;
        })}
      </div>
      {bloqueo && <p className={styles.bloqueo} role="status"><Info size={19} aria-hidden />{bloqueo}</p>}
    </div>}
    {paso === 1 && <div className={styles.grupo}>
      <h3>¿Qué necesitas?</h3>
      <div className={styles.opciones} role="group" aria-label="Tipo de tratamiento">
        {tipos.map(t => <button key={t.id} type="button" className={styles.tratamiento} aria-pressed={tipo === t.id}
          onClick={() => { if (tipo === t.id) return; setTipo(t.id); setHecho(null); setElegido(null); setError(''); }}>
          <span className={styles.tipoIcono}><Activity size={21} aria-hidden /></span>
          <span className={styles.opcionTexto}><strong>{t.nombre}</strong><small><Clock size={13} aria-hidden />{t.minutos} min{t.precio_centimos != null ? ' · ' + (t.precio_centimos === 0 ? 'Gratis' : euros(t.precio_centimos)) : ''}</small></span>
          <span className={styles.radio}>{tipo === t.id && <Check size={14} aria-hidden />}</span>
        </button>)}
      </div>
    </div>}
    {paso === 2 && <div className={styles.grupo}>
      <h3>Elige fecha y hora</h3>
      <div className={styles.calendario}>
        <div className={styles.mes}>
          <div><CalendarDays size={18} aria-hidden /><strong>{mesInicio}{mesInicio !== mesFin ? ' / ' + mesFin : ''}</strong></div>
          <div className={styles.flechas}>
            <button type="button" aria-label="Semana anterior" disabled={semana === 0} onClick={() => cambiarSemana(Math.max(0, semana - 1))}><ChevronLeft size={20} aria-hidden /></button>
            <button type="button" aria-label="Semana siguiente" disabled={(semana + 1) * 7 >= dias.length} onClick={() => cambiarSemana(semana + 1)}><ChevronRight size={20} aria-hidden /></button>
          </div>
        </div>
        <div className={styles.semana} role="group" aria-label="Selecciona un día">{diasSemana.map(d => {
          const f = diaCalendario(d);
          return <button key={d} type="button" className={styles.dia} aria-pressed={dia === d} data-hoy={d === hoy || undefined}
            disabled={!jugador || !tipo || !!bloqueo} onClick={() => cambiarDia(d)} aria-label={fechaCorta(d)}>
            <small>{d === hoy ? 'Hoy' : DIAS[f.getUTCDay()]}</small><strong>{f.getUTCDate()}</strong><span>{mesCorto.format(f)}</span>
          </button>;
        })}</div>
        {(!jugador || !tipo || bloqueo) && <p className={styles.ayuda}>{bloqueo ? 'Selecciona otro jugador para consultar los horarios.' : 'Elige jugador y tratamiento para consultar los horarios.'}</p>}
        {jugador && tipo && !bloqueo && !dia && <p className={styles.ayuda}>Selecciona un día para consultar sus horas libres.</p>}
        {dia && !bloqueo && <div className={styles.disponibilidad} aria-live="polite">
          <div className={styles.horasHeader}><strong>{fechaCorta(dia)}</strong>{huecos && !cargando && !error && <span>{huecos.length} {huecos.length === 1 ? 'hueco libre' : 'huecos libres'}</span>}</div>
          {cargando || huecos === null ? <p className={styles.ayuda}>Buscando horas libres…</p>
            : error ? <p className={styles.ayuda}>No se pudo consultar la disponibilidad.</p>
            : porFisio.length === 0 ? <p className={styles.ayuda}>No quedan horas libres este día. Prueba con otro.</p>
            : <><div className={styles.leyenda}><span><i />Disponible</span><span><i />Seleccionada</span></div>
              {porFisio.map(([fisio, lista]) => <div key={fisio} className={styles.fisioHoras}>
                <span className={styles.fisioNombre}><Stethoscope size={15} aria-hidden />{fisio}</span>
                <div className={styles.horas}>{lista.map(h => <button key={h.staff_id + h.inicio} type="button" className={styles.hora}
                  aria-pressed={elegido?.inicio === h.inicio && elegido.staff_id === h.staff_id} onClick={() => setElegido(h)}>{hora(h.inicio)}</button>)}</div>
              </div>)}
              <p className={styles.ayuda}>Solo se muestran las horas disponibles para tu selección.</p>
            </>}
        </div>}
      </div>
    </div>}
    {paso === 2 && error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    {paso === 2 && elegido && !bloqueo && <div className={styles.confirmacion}>
      <label className={ui.field}>
        <span className={ui.label}>Motivo de la consulta (opcional)</span>
        <textarea className={ui.textarea} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder={demo ? 'Escribe solo un ejemplo ficticio' : 'Por ejemplo: molestias en el tobillo desde el partido del sábado'} />
        <span className={styles.privacidad}><ShieldCheck size={15} aria-hidden />{demo ? 'No escribas información sanitaria real: esta reserva es de prueba.' : 'Solo lo lee la fisioterapeuta.'}</span>
      </label>
      <div className={styles.resumen}>
        <h3>Resumen de la cita</h3>
        <dl><div><dt>Jugador</dt><dd>{jugadores.find(j => j.id === jugador)?.nombre}</dd></div><div><dt>Tratamiento</dt><dd>{tipoElegido?.nombre} · {tipoElegido?.minutos} min</dd></div><div><dt>Fecha</dt><dd>{fechaCorta(elegido.inicio)} · {hora(elegido.inicio)}–{hora(elegido.fin)}</dd></div><div><dt>Profesional</dt><dd>{elegido.fisio}</dd></div>{tipoElegido?.precio_centimos != null && <div><dt>Importe</dt><dd>{euros(tipoElegido.precio_centimos)}</dd></div>}</dl>
        <button className={styles.confirmar} onClick={reservar} disabled={reservando}><CalendarCheck size={20} aria-hidden />{reservando ? 'Reservando…' : demo ? 'Simular reserva' : 'Confirmar cita'}</button>
        {tipoElegido?.precio_centimos ? <p className={styles.resumenNota}>Verás el importe en Pagos.</p> : null}
      </div>
    </div>}
    </div>
    <div className={styles.accionesPaso}>
      {paso > inicioPaso && <button type="button" className={styles.volver} disabled={reservando} onClick={() => setPaso(p => Math.max(inicioPaso, p - 1))}><ChevronLeft size={19} aria-hidden />Atrás</button>}
      {paso < 2 && <button type="button" className={styles.continuar} onClick={avanzar} disabled={!!bloqueo || (paso === 0 ? !jugador : !tipo)}>Continuar<ChevronRight size={19} aria-hidden /></button>}
    </div>
    </>}
  </section>;
}

export function MisCitas({ citas, horasCancelacion, demo = false, onDemoCancel }: { citas: Cita[]; horasCancelacion: number; demo?: boolean; onDemoCancel?: (id: string) => void }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  // eslint-disable-next-line react-hooks/purity -- la hora actual separa próximas y pasadas
  const ahora = Date.now();
  const [canceladasDemo, setCanceladasDemo] = useState<string[]>([]);
  const lista = demo ? citas.map(c => canceladasDemo.includes(c.id) ? { ...c, estado: 'cancelada' } : c) : citas;
  const proximas = lista.filter(c => new Date(c.inicio).getTime() >= ahora && c.estado !== 'cancelada').sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const pasadas = lista.filter(c => new Date(c.inicio).getTime() < ahora || c.estado === 'cancelada');
  const ESTADO: Record<string, [string, string]> = {
    confirmada: ['Confirmada', ui.ok!], pendiente: ['Por confirmar', ui.aviso!], realizada: ['Realizada', ui.neutro!],
    cancelada: ['Cancelada', ui.neutro!], no_presentado: ['No se presentó', ui.error!],
  };
  const cancelar = (id: string) => empezar(async () => {
    if (demo) { setCanceladasDemo(prev => [...prev, id]); onDemoCancel?.(id); setConfirmar(null); return; }
    const r = await accion('retuerto_portal_cancelar_cita', { p_cita_id: id });
    setConfirmar(null);
    if (!r.ok) return setError(r.error ?? 'No se ha podido cancelar.');
    setError('');
    router.refresh();
  });
  const fila = (c: Cita, cancelable: boolean, destacada = false) => {
    const f = new Date(c.inicio);
    const dia = diaMadrid(f);
    const acciones = cancelable && (confirmar === c.id
      ? <div className={styles.cancelarAcciones}><button className={ui.btnDanger} onClick={() => cancelar(c.id)} disabled={pendiente}>Sí, cancelar</button><button className={ui.btnGhost} onClick={() => setConfirmar(null)}>Conservar cita</button></div>
      : <button className={styles.cancelar} onClick={() => setConfirmar(c.id)}>Cancelar cita</button>);
    return <li key={c.id} className={destacada ? styles.citaDestacada : styles.cita} data-estado={c.estado}>
      <div className={styles.citaCuerpo}>
        <div className={styles.fechaCita}><span>{mesCorto.format(f)}</span><strong>{dia.slice(-2)}</strong><small>{DIAS[diaCalendario(dia).getUTCDay()]}</small></div>
        <div className={styles.citaTexto}>
          <span className={styles.estado}><i />{ESTADO[c.estado]?.[0] ?? c.estado}</span>
          <h3>{c.jugador ?? 'Jugador'}</h3>
          <p>{c.tipo ?? 'Cita de fisioterapia'}</p>
          <span className={styles.horario}><Clock size={15} aria-hidden />{hora(c.inicio)}–{hora(c.fin)}</span>
          {c.fisio && <span className={styles.profesional}><Stethoscope size={15} aria-hidden />{c.fisio}</span>}
        </div>
      </div>
      {acciones}
    </li>;
  };
  return <section className={styles.misCitas} aria-labelledby="mis-citas">
    <div className={styles.citasHeader}><h2 id="mis-citas">Mis citas</h2><CalendarDays size={22} aria-hidden /></div>
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    {proximas.length ? <>
      <p className={styles.subtitulo}>Próxima cita</p>
      <ul className={styles.listaCitas}>{proximas.map((c, i) => fila(c, true, i === 0))}</ul>
    </> : <div className={styles.sinCitas}><CalendarCheck size={25} aria-hidden /><strong>No tienes citas próximas</strong><p>Puedes solicitar una nueva cita desde la agenda.</p></div>}
    <p className={styles.politica}><Info size={17} aria-hidden /><span>Cancelación hasta {horasCancelacion} horas antes. Después, contacta con el club.</span></p>
    {pasadas.length > 0 && <details className={styles.historial}>
      <summary><History size={17} aria-hidden />Citas anteriores ({pasadas.length})</summary>
      <ul className={styles.listaCitas}>{pasadas.map(c => fila(c, false))}</ul>
    </details>}
  </section>;
}
