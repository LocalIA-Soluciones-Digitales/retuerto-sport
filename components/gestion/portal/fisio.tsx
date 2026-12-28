'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, euros, fechaCorta, hora, sumarDias, madridAIso } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';

interface Tipo { id: string; nombre: string; minutos: number; precio_centimos: number | null }
interface Hueco { staff_id: string; fisio: string; inicio: string; fin: string }
export interface EstadoJugador { id: string; activas: number; proxima: string | null; faltas: number }
interface Cita { id: string; inicio: string; fin: string; estado: string; jugador: string | null; tipo: string | null; fisio: string | null; motivo: string | null }

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** Por qué este jugador no puede reservar ahora (o null si puede). */
export function bloqueoFisio(e: EstadoJugador | undefined, maxActivas: number, faltasMax: number, desdePortal = true): string | null {
  if (!e) return null;
  if (maxActivas > 0 && e.activas >= maxActivas) return `Ya tiene cita${e.proxima ? ` el ${fechaCorta(e.proxima)} a las ${hora(e.proxima)}` : ''}. Cuando pase podrá pedir otra.`;
  if (desdePortal && faltasMax > 0 && e.faltas >= faltasMax) return `Ha faltado a ${e.faltas} citas sin avisar. La próxima tiene que pedirla su entrenador.`;
  return null;
}

export function ReservaFisio({ jugadores, tipos, diasMax, estados = [], maxActivas = 0, faltasMax = 0, demo = false }: {
  jugadores: { id: string; nombre: string }[]; tipos: Tipo[]; diasMax: number; estados?: EstadoJugador[]; maxActivas?: number; faltasMax?: number; demo?: boolean;
}) {
  const router = useRouter();
  const hoy = diaMadrid();
  const dias = useMemo(() => Array.from({ length: diasMax + 1 }, (_, i) => sumarDias(hoy, i)), [hoy, diasMax]);
  const [jugador, setJugador] = useState(jugadores.length === 1 ? jugadores[0]!.id : '');
  const [tipo, setTipo] = useState(tipos.length === 1 ? tipos[0]!.id : '');
  const [dia, setDia] = useState('');
  // Las horas se guardan con la consulta que las pidió: si cambia jugador, tipo o día, dejan de valer.
  const [resultado, setResultado] = useState<{ clave: string; huecos: Hueco[] } | null>(null);
  const [seleccion, setSeleccion] = useState<Hueco | null>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState('');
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
    if (!elegido) return;
    if (demo) { setHecho(`Cita simulada: ${fechaCorta(elegido.inicio)} a las ${hora(elegido.inicio)}. No se ha reservado ninguna cita real.`); setElegido(null); setResultado(null); setDia(''); setMotivo(''); return; }
    const r = await accion<{ estado: string }>('retuerto_portal_reservar_cita', {
      p_jugador_id: jugador, p_tipo_id: tipo, p_staff_id: elegido.staff_id, p_inicio: elegido.inicio, p_motivo: motivo.trim() || null,
    });
    // Si el hueco se ha ocupado mientras tanto, se vuelven a pedir las horas libres.
    if (!r.ok) { setError(r.error ?? 'No se ha podido reservar.'); setRecarga(n => n + 1); return; }
    setHecho(`Cita ${r.data?.estado === 'confirmada' ? 'confirmada' : 'pedida (la fisio la confirmará)'}: ${fechaCorta(elegido.inicio)} a las ${hora(elegido.inicio)} con ${elegido.fisio}.`);
    setElegido(null); setResultado(null); setDia(''); setMotivo('');
    router.refresh();
  });

  if (!tipos.length) return <p className={ui.empty}>Ahora mismo no se pueden pedir citas online. Llama al club.</p>;
  if (!jugadores.length) return <p className={ui.empty}>No hay jugadores en tu ficha.</p>;

  return <section className={styles.pasos} aria-label="Pedir cita">
    {hecho && <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />{hecho}</p>}
    {jugadores.length > 1 && <div className={styles.paso}>
      <p className={styles.pasoTitulo}><b>1</b>¿Para quién?</p>
      <div className={styles.opciones}>{jugadores.map(j => <button key={j.id} type="button" className={styles.opcion} aria-pressed={jugador === j.id} onClick={() => { setJugador(j.id); setHecho(''); setDia(''); }}>{j.nombre}
        {bloqueoFisio(estados.find(e => e.id === j.id), maxActivas, faltasMax) && <small>{estados.find(e => e.id === j.id)!.activas ? 'Ya tiene cita' : 'Por su entrenador'}</small>}</button>)}</div>
    </div>}
    {bloqueo && <p className={ui.alert} role="status"><TriangleAlert size={18} aria-hidden />{bloqueo}</p>}
    <div className={styles.paso}>
      <p className={styles.pasoTitulo}><b>{jugadores.length > 1 ? 2 : 1}</b>¿Qué necesitas?</p>
      <div className={styles.opciones}>{tipos.map(t => <button key={t.id} type="button" className={styles.opcion} aria-pressed={tipo === t.id} onClick={() => { setTipo(t.id); setHecho(''); }}>
        {t.nombre}<small>{t.minutos} min{t.precio_centimos ? ` · ${euros(t.precio_centimos)}` : ''}</small>
      </button>)}</div>
    </div>
    <div className={styles.paso}>
      <p className={styles.pasoTitulo}><b>{jugadores.length > 1 ? 3 : 2}</b>Elige el día</p>
      <div className={styles.dias} role="group" aria-label="Días disponibles">{dias.map(d => {
        const f = new Date(`${d}T12:00:00Z`);
        return <button key={d} type="button" className={styles.dia} aria-pressed={dia === d} disabled={!jugador || !tipo || !!bloqueo} onClick={() => { setDia(d); setHecho(''); setError(''); }}
          aria-label={fechaCorta(d)}>
          <small>{d === hoy ? 'hoy' : DIAS[f.getUTCDay()]}</small><strong>{f.getUTCDate()}</strong>
        </button>;
      })}</div>
      {(!jugador || !tipo) && <p className={ui.help}>Elige antes {!jugador ? 'el jugador' : 'el tipo de cita'}.</p>}
    </div>
    {dia && !bloqueo && <div className={styles.paso} aria-live="polite">
      <p className={styles.pasoTitulo}><b>{jugadores.length > 1 ? 4 : 3}</b>Elige la hora · {fechaCorta(dia)}</p>
      {cargando || huecos === null ? <p className={ui.muted}>Buscando horas libres…</p>
        : porFisio.length === 0 ? <p className={ui.empty}>No quedan horas libres este día. Prueba con otro.</p>
        : porFisio.map(([fisio, lista]) => <div key={fisio} className={ui.section}>
          {porFisio.length > 1 && <p className={ui.label} style={{ margin: 0 }}>{fisio}</p>}
          <div className={styles.horas}>{lista.map(h => <button key={h.staff_id + h.inicio} type="button" className={styles.hora}
            aria-pressed={elegido?.inicio === h.inicio && elegido.staff_id === h.staff_id} onClick={() => setElegido(h)}>{hora(h.inicio)}</button>)}</div>
        </div>)}
    </div>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    {elegido && <div className={styles.paso}>
      <label className={ui.field}>
        <span className={ui.label}>¿Qué le pasa? (opcional)</span>
        <textarea className={ui.textarea} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Por ejemplo: molestias en el tobillo desde el partido del sábado" />
        <span className={ui.help}>{demo ? 'No escribas información sanitaria real: esta reserva es de prueba.' : 'Solo lo lee la fisioterapeuta.'}</span>
      </label>
      <div className={styles.resumen}>
        <span><strong>{fechaCorta(elegido.inicio)} · {hora(elegido.inicio)}</strong><br /><span className={ui.muted}>{tipoElegido?.nombre} con {elegido.fisio}{tipoElegido?.precio_centimos ? ` · ${euros(tipoElegido.precio_centimos)}` : ''}</span></span>
        <button className={ui.btn} onClick={reservar} disabled={reservando}>{reservando ? 'Reservando…' : demo ? 'Simular reserva' : 'Confirmar cita'}</button>
      </div>
      {tipoElegido?.precio_centimos ? <p className={ui.help}>Esta cita tiene un coste de {euros(tipoElegido.precio_centimos)}. Lo verás en Pagos.</p> : null}
    </div>}
  </section>;
}

export function MisCitas({ citas, horasCancelacion, demo = false }: { citas: Cita[]; horasCancelacion: number; demo?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  // eslint-disable-next-line react-hooks/purity -- la hora actual separa próximas y pasadas
  const ahora = Date.now();
  const [canceladasDemo, setCanceladasDemo] = useState<string[]>([]);
  const lista = demo ? citas.map(c => canceladasDemo.includes(c.id) ? { ...c, estado: 'cancelada' } : c) : citas;
  const proximas = lista.filter(c => new Date(c.inicio).getTime() >= ahora && c.estado !== 'cancelada').reverse();
  const pasadas = lista.filter(c => new Date(c.inicio).getTime() < ahora || c.estado === 'cancelada');
  const ESTADO: Record<string, [string, string]> = {
    confirmada: ['Confirmada', ui.ok!], pendiente: ['Por confirmar', ui.aviso!], realizada: ['Realizada', ui.neutro!],
    cancelada: ['Cancelada', ui.neutro!], no_presentado: ['No se presentó', ui.error!],
  };
  const cancelar = (id: string) => empezar(async () => {
    if (demo) { setCanceladasDemo(prev => [...prev, id]); setConfirmar(null); return; }
    const r = await accion('retuerto_portal_cancelar_cita', { p_cita_id: id });
    setConfirmar(null);
    if (!r.ok) return setError(r.error ?? 'No se ha podido cancelar.');
    setError('');
    router.refresh();
  });
  const fila = (c: Cita, cancelable: boolean) => <li key={c.id} className={ui.listItem}>
    <div>
      <p className={ui.listTitle}>{fechaCorta(c.inicio)} · {hora(c.inicio)}</p>
      <p className={ui.listMeta}>{c.jugador} · {c.tipo}{c.fisio ? ` · ${c.fisio}` : ''}</p>
    </div>
    <div className={ui.actions} style={{ justifyContent: 'flex-end' }}>
      <span className={`${ui.badge} ${ESTADO[c.estado]?.[1] ?? ''}`}>{ESTADO[c.estado]?.[0] ?? c.estado}</span>
      {cancelable && (confirmar === c.id
        ? <><button className={`${ui.btnDanger} ${ui.small}`} onClick={() => cancelar(c.id)} disabled={pendiente}>Sí, cancelar</button><button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setConfirmar(null)}>No</button></>
        : <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setConfirmar(c.id)}>Cancelar</button>)}
    </div>
  </li>;
  return <section className={ui.section} aria-labelledby="mis-citas">
    <h2 className={ui.sectionTitle} id="mis-citas">Mis citas</h2>
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    {proximas.length ? <ul className={ui.list}>{proximas.map(c => fila(c, true))}</ul> : <p className={ui.empty}>No tienes citas próximas.</p>}
    <p className={ui.help}>Puedes cancelar hasta {horasCancelacion} horas antes. Después, llama al club.</p>
    {pasadas.length > 0 && <details>
      <summary className={ui.label} style={{ cursor: 'pointer', padding: '6px 0' }}>Citas anteriores ({pasadas.length})</summary>
      <ul className={ui.list} style={{ marginTop: 8 }}>{pasadas.map(c => fila(c, false))}</ul>
    </details>}
  </section>;
}
