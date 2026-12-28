'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Calendar, MapPin, TriangleAlert, Users, UserRound, ChevronRight } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros, fechaHora, diaMadrid } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';
import { Progreso, ResumenGestion, ResultadoGestion } from './flujo';

export interface Evento {
  id: string; titulo: string; descripcion: string | null; tipo: string; inicio: string; fin: string | null; lugar: string | null;
  precio_centimos: number; plazas: number | null; ocupadas: number; abierta: boolean; equipo_ids: string[];
}
export interface Inscripcion { id: string; evento_id: string; jugador_id: string; jugador: string; estado: 'pendiente_pago' | 'confirmada' | 'lista_espera' }

const ESTADO = { pendiente_pago: ['Pendiente de pago', ui.aviso], confirmada: ['Inscrito', ui.ok], lista_espera: ['Lista de espera', ui.info] } as const;
const RESULTADO = {
  confirmada: 'Inscripción confirmada.',
  pendiente_pago: 'Inscripción hecha. Queda confirmada al pagarla.',
  lista_espera: 'No quedan plazas: queda en lista de espera y os avisaremos si se libera una.',
} as const;

function FilaJugador({ evento, jugador, inscripcion: inicial, demo = false }: { evento: Evento; jugador: { id: string; nombre: string }; inscripcion?: Inscripcion; demo?: boolean }) {
  const router = useRouter();
  const [inscripcionDemo, setInscripcionDemo] = useState(inicial);
  const inscripcion = demo ? inscripcionDemo : inicial;
  const [abierto, setAbierto] = useState(false);
  const [revisar, setRevisar] = useState(false);
  const [obs, setObs] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [seguro, setSeguro] = useState(false);
  const [pendiente, empezar] = useTransition();
  const id = `${evento.id.slice(0, 8)}-${jugador.id.slice(0, 8)}`;

  const inscribir = () => empezar(async () => {
    if (demo) { setInscripcionDemo({ id: 'demo', evento_id: evento.id, jugador_id: jugador.id, jugador: jugador.nombre, estado: evento.precio_centimos ? 'pendiente_pago' : 'confirmada' }); setAbierto(false); setObs(''); setMensaje('Inscripción simulada.'); return; }
    const r = await accion<{ estado: Inscripcion['estado'] }>('retuerto_portal_inscribir', { p_evento_id: evento.id, p_jugador_id: jugador.id, p_observaciones: obs || null });
    if (!r.ok) return setError(r.error ?? 'No se ha podido inscribir.');
    setError(''); setAbierto(false); setObs('');
    setMensaje(RESULTADO[r.data?.estado ?? 'confirmada']);
    router.refresh();
  });
  const cancelar = () => empezar(async () => {
    if (demo) { setInscripcionDemo(undefined); setSeguro(false); setMensaje('Inscripción de prueba cancelada.'); return; }
    const r = await accion('retuerto_portal_cancelar_inscripcion', { p_inscripcion_id: inscripcion!.id });
    if (!r.ok) return setError(r.error ?? 'No se ha podido cancelar.');
    setError(''); setSeguro(false); setMensaje('Inscripción cancelada.');
    router.refresh();
  });

  return <div className={styles.inscripcionJugador}>
    <div className={styles.filaEntre}>
      <strong className={styles.nombreInscrito}><UserRound size={17} aria-hidden />{jugador.nombre}</strong>
      {inscripcion ? <span className={ui.actions}>
        <span className={`${ui.badge} ${ESTADO[inscripcion.estado][1]}`}>{ESTADO[inscripcion.estado][0]}</span>
        {inscripcion.estado === 'pendiente_pago' && <Link className={`${ui.btn} ${ui.small}`} href={demo ? "/mi-club-demo/pagos" : "/mi-club/pagos"}>Pagar</Link>}
        {seguro
          ? <><button className={`${ui.btnDanger} ${ui.small}`} onClick={cancelar} disabled={pendiente}>Sí, cancelar</button>
              <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setSeguro(false)}>No</button></>
          : <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setSeguro(true)}>Cancelar</button>}
      </span> : evento.abierta
        ? !abierto && <button className={`${ui.btnSec} ${ui.small}`} onClick={() => { setAbierto(true); setMensaje(''); setRevisar(false); setError(''); }}>Inscribir <ChevronRight size={16} aria-hidden /></button>
        : <span className={ui.muted} style={{ fontSize: 14 }}>Inscripción cerrada</span>}
    </div>
    {abierto && !inscripcion && <>
      <Progreso pasos={['Datos', 'Revisar', 'Inscripción']} actual={revisar ? 1 : 0} />
      {revisar ? <ResumenGestion titulo="Revisa la inscripción" datos={[{ etiqueta: 'Jugador', valor: jugador.nombre }, { etiqueta: 'Actividad', valor: evento.titulo }, { etiqueta: 'Fecha', valor: fechaHora(evento.inicio) }, { etiqueta: 'Precio', valor: evento.precio_centimos ? euros(evento.precio_centimos) : 'Gratis' }, ...(obs.trim() ? [{ etiqueta: 'Observaciones', valor: obs }] : [])]}>
        <div className={ui.actions}><button className={ui.btnSec} disabled={pendiente} onClick={() => setRevisar(false)}>Atrás</button><button className={ui.btn} onClick={inscribir} disabled={pendiente}>{pendiente ? 'Inscribiendo…' : demo ? 'Simular inscripción' : 'Confirmar inscripción'}</button></div>
      </ResumenGestion> : <>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`obs-${id}`}>Observaciones (opcional)</label>
          <textarea id={`obs-${id}`} className={ui.textarea} rows={2} maxLength={500} value={obs} onChange={e => setObs(e.target.value)} placeholder={demo ? "Solo datos ficticios" : "Alergias, talla de camiseta, quién le recoge…"} />
        </div>
        <div className={ui.actions}>
          <button className={ui.btn} onClick={() => setRevisar(true)}>Revisar inscripción</button>
          <button className={ui.btnGhost} onClick={() => setAbierto(false)}>Cancelar</button>
        </div>
      </>}
    </>}
    {mensaje && inscripcion ? <ResultadoGestion titulo={demo ? 'Inscripción de prueba' : ESTADO[inscripcion.estado][0]} detalle={mensaje} pendiente={inscripcion.estado !== 'confirmada'} datos={[{ etiqueta: 'Jugador', valor: jugador.nombre }, { etiqueta: 'Actividad', valor: evento.titulo }]} /> : mensaje && <p className={ui.help} role="status">{mensaje}</p>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
  </div>;
}

export function TarjetaEvento({ evento: e, jugadores, inscripciones, demo = false }: { evento: Evento; jugadores: { id: string; nombre: string }[]; inscripciones: Inscripcion[]; demo?: boolean }) {
  const libres = e.plazas == null ? null : Math.max(0, e.plazas - e.ocupadas);
  const fechaInicio = diaMadrid(new Date(e.inicio));
  return <article className={styles.eventoCard}>
    <div className={styles.eventoHeader}>
      <div className={styles.eventoFecha}><strong>{fechaInicio.slice(-2)}</strong><span>{new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'Europe/Madrid' }).format(new Date(e.inicio))}</span></div>
      <div><span className={`${ui.badge} ${e.abierta ? ui.ok : ui.neutro}`}>{e.abierta ? 'Inscripción abierta' : 'Cerrada'}</span><h3>{e.titulo}</h3></div>
    </div>
    <p className={`${styles.tarjetaMeta} ${styles.metaIconos}`}>
      <span><Calendar size={15} aria-hidden /> {fechaHora(e.inicio)}</span>
      {e.lugar && <span><MapPin size={15} aria-hidden /> {e.lugar}</span>}
      <span><Users size={15} aria-hidden /> {libres == null ? 'Sin límite de plazas' : libres ? `${libres} de ${e.plazas} plazas libres` : 'Completo · lista de espera'}</span>
    </p>
    {libres != null && e.plazas != null && e.plazas > 0 && <div className={styles.plazas} role="meter" aria-label="Plazas ocupadas" aria-valuemin={0} aria-valuemax={e.plazas} aria-valuenow={Math.min(e.ocupadas,e.plazas)}><span style={{ width: `${Math.min(100, Math.max(0, e.ocupadas / e.plazas * 100))}%` }} /></div>}
    {e.descripcion && <p className={styles.eventoDescripcion}>{e.descripcion}</p>}
    <p className={styles.eventoPrecio}><strong className={styles.precio}>{e.precio_centimos ? euros(e.precio_centimos) : 'Gratis'}</strong>{e.precio_centimos > 0 && <span className={ui.muted}> por jugador</span>}</p>
    <h4 className={styles.subseccion}>Inscripciones de tu familia</h4>
    {jugadores.length === 0 && <p className={ui.help}>No tienes jugadores vinculados.</p>}
    {jugadores.map(j => <FilaJugador key={j.id} evento={e} jugador={j} demo={demo} inscripcion={inscripciones.find(i => i.evento_id === e.id && i.jugador_id === j.id)} />)}
  </article>;
}
