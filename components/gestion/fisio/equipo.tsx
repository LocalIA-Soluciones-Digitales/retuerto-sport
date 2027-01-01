'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { CalendarCheck, CircleCheck, HeartPulse, Search, TriangleAlert, UserX } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, euros, fechaCorta, hora, sumarDias } from '@/lib/gestion/formato';
import { Avatar } from '../recurso';
import { bloqueoFisio, type EstadoJugador } from '../portal/fisio';
import ui from '../ui.module.css';
import { FASES, TONO_FASE, type Fase } from './tipos';
import styles from './equipo.module.css';

export interface DatosEquipoFisio {
  tipos: { id: string; nombre: string; minutos: number; precio_centimos: number | null }[];
  dias_max: number;
  max_activas: number;
  faltas_max: number;
  equipos: { id: string; nombre: string }[];
  jugadores: (EstadoJugador & { nombre: string; equipo_id: string | null; equipo: string | null })[];
  citas: { id: string; inicio: string; fin: string; estado: string; origen: string; jugador_id: string; jugador: string; equipo: string | null; fisio: string | null }[];
}
interface Hueco { staff_id: string; fisio: string; inicio: string; fin: string }

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const ORIGEN: Record<string, string> = { portal: 'Familia', entrenador: 'Entrenador', panel: 'Fisio' };

export interface Baja { jugador_id: string; jugador: string; equipo: string | null; estado: Fase; indicaciones: string | null; vuelta: string | null }

/** Quién no está al cien por cien y qué puede hacer. El entrenador no ve la lesión. */
function Bajas({ bajas, jugadores, variosEquipos }: { bajas: Baja[]; jugadores: DatosEquipoFisio['jugadores']; variosEquipos: boolean }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [jugador, setJugador] = useState('');
  const [texto, setTexto] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const grupos = [...new Set(jugadores.map(j => j.equipo ?? 'Sin equipo'))];

  return <section className={styles.card} aria-labelledby="bajas">
    <h2 id="bajas" className={styles.cab}><HeartPulse size={16} aria-hidden />Lesionados <small>{bajas.length}</small></h2>
    {msg && <p className={msg.ok ? ui.success : ui.alert} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</p>}
    {bajas.length ? <ul className={styles.bajas}>{bajas.map(b => <li key={b.jugador_id}>
      <p><strong>{b.jugador}</strong><span className={`${ui.badge} ${ui[TONO_FASE[b.estado]]}`}>{FASES[b.estado]}</span></p>
      {b.indicaciones && <p>{b.indicaciones}</p>}
      {(variosEquipos || b.vuelta) && <small>{[variosEquipos ? b.equipo : null, b.vuelta ? `vuelta prevista ${fechaCorta(b.vuelta)}` : null].filter(Boolean).join(' · ')}</small>}
    </li>)}</ul> : <p className={ui.muted}>Todos pueden entrenar.</p>}
    {abierto ? <form className={styles.paso} onSubmit={e => { e.preventDefault(); empezar(async () => {
      const r = await accion('retuerto_entrenador_avisar_lesion', { p_jugador_id: jugador, p_descripcion: texto });
      if (!r.ok) return setMsg({ ok: false, texto: r.error ?? 'No se ha podido avisar.' });
      setMsg({ ok: true, texto: 'Fisioterapia ya tiene el aviso.' }); setAbierto(false); setJugador(''); setTexto(''); router.refresh();
    }); }}>
      <label className={ui.field}><span className={ui.label}>Jugador</span><select className={ui.select} value={jugador} onChange={e => setJugador(e.target.value)} required>
        <option value="">Elige…</option>
        {grupos.map(g => <optgroup key={g} label={g}>{jugadores.filter(j => (j.equipo ?? 'Sin equipo') === g).map(j => <option key={j.id} value={j.id}>{j.nombre}</option>)}</optgroup>)}
      </select></label>
      <label className={ui.field}><span className={ui.label}>Qué ha pasado</span><input className={ui.input} value={texto} onChange={e => setTexto(e.target.value)} required minLength={3} maxLength={300} placeholder="P. ej. Se ha torcido el tobillo en el partido" /></label>
      <div className={ui.actions}><button className={`${ui.btn} ${ui.small}`} disabled={pendiente}>{pendiente ? 'Enviando…' : 'Avisar a fisioterapia'}</button>
        <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setAbierto(false)}>Cancelar</button></div>
    </form> : <div><button type="button" className={`${ui.btnSec} ${ui.small}`} onClick={() => { setAbierto(true); setMsg(null); }}>Avisar de una lesión</button></div>}
  </section>;
}

export function FisioEquipo({ datos, bajas }: { datos: DatosEquipoFisio; bajas: Baja[] }) {
  const router = useRouter();
  const hoy = diaMadrid();
  const dias = useMemo(() => Array.from({ length: Math.min(datos.dias_max, 20) + 1 }, (_, i) => sumarDias(hoy, i)), [hoy, datos.dias_max]);
  const [equipo, setEquipo] = useState(datos.equipos.length === 1 ? datos.equipos[0]!.id : '');
  const [busca, setBusca] = useState('');
  const [jugador, setJugador] = useState('');
  const [tipo, setTipo] = useState(datos.tipos.length === 1 ? datos.tipos[0]!.id : '');
  const [dia, setDia] = useState('');
  const [resultado, setResultado] = useState<{ clave: string; huecos: Hueco[] } | null>(null);
  const [elegido, setElegido] = useState<Hueco | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [cargando, empezarCarga] = useTransition();
  const [guardando, empezar] = useTransition();

  const clave = jugador && tipo && dia ? `${jugador}|${tipo}|${dia}|${recarga}` : '';
  const huecos = clave && resultado?.clave === clave ? resultado.huecos : null;
  const seleccionado = datos.jugadores.find(j => j.id === jugador);
  const bloqueo = bloqueoFisio(seleccionado, datos.max_activas, datos.faltas_max, false);
  const tipoElegido = datos.tipos.find(t => t.id === tipo);

  useEffect(() => {
    if (!clave || bloqueo) return;
    let vigente = true;
    empezarCarga(async () => {
      const r = await accion<Hueco[]>('retuerto_entrenador_huecos', { p_fecha: dia, p_tipo_id: tipo, p_jugador_id: jugador });
      if (!vigente) return;
      if (!r.ok) setMsg({ ok: false, texto: r.error ?? 'No se han podido cargar las horas.' });
      setResultado({ clave, huecos: r.ok ? r.data ?? [] : [] });
    });
    return () => { vigente = false; };
  }, [clave, bloqueo, jugador, tipo, dia]);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return datos.jugadores.filter(j => (!equipo || j.equipo_id === equipo) && (!q || j.nombre.toLowerCase().includes(q)));
  }, [datos.jugadores, equipo, busca]);

  // eslint-disable-next-line react-hooks/purity -- la hora actual separa próximas y pasadas
  const ahora = Date.now();
  const proximas = datos.citas.filter(c => new Date(c.fin).getTime() > ahora && ['pendiente', 'confirmada'].includes(c.estado));
  const porDia = useMemo(() => {
    const m = new Map<string, typeof proximas>();
    for (const c of proximas) { const d = diaMadrid(new Date(c.inicio)); m.set(d, [...(m.get(d) ?? []), c]); }
    return [...m.entries()];
  }, [proximas]);
  const conFaltas = datos.jugadores.filter(j => j.faltas > 0).sort((a, b) => b.faltas - a.faltas);
  const atendidos = datos.citas.filter(c => c.estado === 'realizada').length;

  const reservar = () => empezar(async () => {
    if (!elegido || !seleccionado) return;
    const r = await accion<{ estado: string }>('retuerto_entrenador_reservar_cita', { p_jugador_id: jugador, p_tipo_id: tipo, p_staff_id: elegido.staff_id, p_inicio: elegido.inicio });
    if (!r.ok) { setMsg({ ok: false, texto: r.error ?? 'No se ha podido reservar.' }); setRecarga(n => n + 1); return; }
    setMsg({ ok: true, texto: `${seleccionado.nombre}: ${fechaCorta(elegido.inicio)} a las ${hora(elegido.inicio)} con ${elegido.fisio}. Su familia recibe el aviso en Mi club.` });
    setElegido(null); setResultado(null); setDia(''); setJugador('');
    router.refresh();
  });

  const cancelar = (id: string) => empezar(async () => {
    const r = await accion('retuerto_entrenador_cancelar_cita', { p_cita_id: id });
    setConfirmar(null);
    setMsg(r.ok ? { ok: true, texto: 'Cita cancelada. La familia recibe el aviso.' } : { ok: false, texto: r.error ?? 'No se ha podido cancelar.' });
    if (r.ok) router.refresh();
  });

  if (!datos.equipos.length) return <p className={ui.empty}>No tienes equipos asignados. Pide a coordinación que te añada al cuerpo técnico de tu equipo.</p>;

  return <div className={styles.rejilla}>
    <section className={styles.card} aria-labelledby="pedir">
      <h2 id="pedir" className={styles.cab}><CalendarCheck size={16} aria-hidden />Pedir cita para un jugador</h2>
      {msg && <p className={msg.ok ? ui.success : ui.alert} role={msg.ok ? 'status' : 'alert'}>{msg.ok ? <CircleCheck size={18} aria-hidden /> : <TriangleAlert size={18} aria-hidden />}{msg.texto}</p>}

      <div className={styles.paso}>
        <p className={styles.pasoTitulo}><b>1</b>Jugador</p>
        <div className={styles.filtros}>
          {datos.equipos.length > 1 && <select className={ui.select} value={equipo} onChange={e => setEquipo(e.target.value)} aria-label="Equipo">
            <option value="">Todos los equipos</option>
            {datos.equipos.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>}
          <label className={styles.buscar}><Search size={15} aria-hidden /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar jugador" aria-label="Buscar jugador" /></label>
        </div>
        <ul className={styles.jugadores}>
          {lista.map(j => {
            const b = bloqueoFisio(j, datos.max_activas, datos.faltas_max, false);
            return <li key={j.id}><button type="button" className={styles.jugador} aria-pressed={jugador === j.id}
              onClick={() => { setJugador(j.id); setDia(''); setElegido(null); setMsg(null); }}>
              <Avatar nombre={j.nombre} />
              <span><strong>{j.nombre}</strong><small>{[datos.equipos.length > 1 ? j.equipo : null, j.proxima ? `Cita ${fechaCorta(j.proxima)} ${hora(j.proxima)}` : null].filter(Boolean).join(' · ') || ' '}</small></span>
              {j.faltas > 0 && <span className={`${ui.badge} ${j.faltas >= datos.faltas_max && datos.faltas_max > 0 ? ui.error : ui.aviso}`} title="Faltas sin avisar">{j.faltas} {j.faltas === 1 ? 'falta' : 'faltas'}</span>}
              {b && j.activas > 0 && <span className={`${ui.badge} ${ui.ok}`}>Con cita</span>}
            </button></li>;
          })}
          {!lista.length && <li className={ui.muted}>Ningún jugador coincide.</li>}
        </ul>
      </div>

      {seleccionado && <>
        {bloqueo && <p className={ui.alert} role="status"><TriangleAlert size={18} aria-hidden />{bloqueo}</p>}
        {!bloqueo && datos.tipos.length > 1 && <div className={styles.paso}>
          <p className={styles.pasoTitulo}><b>2</b>Tipo</p>
          <div className={styles.chips}>{datos.tipos.map(t => <button key={t.id} type="button" className={styles.chip} aria-pressed={tipo === t.id} onClick={() => { setTipo(t.id); setElegido(null); }}>
            {t.nombre}<small>{t.minutos} min{t.precio_centimos ? ` · ${euros(t.precio_centimos)}` : ''}</small></button>)}</div>
        </div>}
        {!bloqueo && <div className={styles.paso}>
          <p className={styles.pasoTitulo}><b>{datos.tipos.length > 1 ? 3 : 2}</b>Día</p>
          <div className={styles.dias}>{dias.map(d => {
            const f = new Date(`${d}T12:00:00Z`);
            return <button key={d} type="button" className={styles.dia} aria-pressed={dia === d} disabled={!tipo} aria-label={fechaCorta(d)}
              onClick={() => { setDia(d); setElegido(null); setMsg(null); }}><small>{d === hoy ? 'hoy' : DIAS[f.getUTCDay()]}</small><strong>{f.getUTCDate()}</strong></button>;
          })}</div>
        </div>}
        {!bloqueo && dia && <div className={styles.paso} aria-live="polite">
          <p className={styles.pasoTitulo}><b>{datos.tipos.length > 1 ? 4 : 3}</b>Hora · {fechaCorta(dia)}</p>
          {cargando || huecos === null ? <p className={ui.muted}>Buscando horas libres…</p>
            : !huecos.length ? <p className={ui.empty}>No quedan horas libres ese día.</p>
            : <div className={styles.chips}>{huecos.map(h => <button key={h.staff_id + h.inicio} type="button" className={styles.hora}
                aria-pressed={elegido?.inicio === h.inicio && elegido.staff_id === h.staff_id} onClick={() => setElegido(h)}>
                {hora(h.inicio)}{new Set(huecos.map(x => x.fisio)).size > 1 && <small>{h.fisio}</small>}</button>)}</div>}
        </div>}
        {elegido && <div className={styles.resumen}>
          <span><strong>{seleccionado.nombre}</strong><br /><span className={ui.muted}>{fechaCorta(elegido.inicio)} · {hora(elegido.inicio)} · {tipoElegido?.nombre} con {elegido.fisio}</span></span>
          <button className={ui.btn} onClick={reservar} disabled={guardando}>{guardando ? 'Reservando…' : 'Reservar'}</button>
        </div>}
      </>}
    </section>

    <div className={styles.lado}>
      <Bajas bajas={bajas} jugadores={datos.jugadores} variosEquipos={datos.equipos.length > 1} />
      <section className={styles.card} aria-labelledby="proximas">
        <h2 id="proximas" className={styles.cab}>Próximas citas <small>{proximas.length}</small></h2>
        {!porDia.length ? <p className={ui.empty}>Ningún jugador tiene cita.</p> : porDia.map(([d, citas]) => <div key={d} className={styles.diaGrupo}>
          <p className={styles.diaTitulo}>{d === hoy ? 'Hoy' : fechaCorta(d)}</p>
          <ul className={styles.citas}>{citas.map(c => <li key={c.id}>
            <span className={styles.citaHora}>{hora(c.inicio)}</span>
            <span className={styles.citaTexto}><strong>{c.jugador}</strong><small>{[datos.equipos.length > 1 ? c.equipo : null, c.fisio, `pedida por ${ORIGEN[c.origen]?.toLowerCase() ?? c.origen}`].filter(Boolean).join(' · ')}</small></span>
            {c.estado === 'pendiente' && <span className={`${ui.badge} ${ui.aviso}`}>Por confirmar</span>}
            {confirmar === c.id
              ? <span className={styles.citaAcciones}><button className={`${ui.btnDanger} ${ui.small}`} onClick={() => cancelar(c.id)} disabled={guardando}>Cancelar cita</button><button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setConfirmar(null)}>No</button></span>
              : <button className={`${ui.btnGhost} ${ui.small}`} onClick={() => setConfirmar(c.id)} disabled={new Date(c.inicio).getTime() <= ahora}>Cancelar</button>}
          </li>)}</ul>
        </div>)}
      </section>

      <section className={styles.card} aria-labelledby="control">
        <h2 id="control" className={styles.cab}><UserX size={16} aria-hidden />Faltas sin avisar</h2>
        <p className={ui.help}>{datos.faltas_max > 0
          ? `Con ${datos.faltas_max} faltas, la familia ya no puede reservar desde Mi club y la cita la pides tú. Las faltas se olvidan con el tiempo.`
          : 'Las faltas no bloquean la reserva desde Mi club.'} Atendidos en las dos últimas semanas: {atendidos}.</p>
        {!conFaltas.length ? <p className={ui.muted}>Nadie ha faltado.</p> : <ul className={styles.faltas}>{conFaltas.map(j => <li key={j.id}>
          <Avatar nombre={j.nombre} /><span>{j.nombre}{datos.equipos.length > 1 && j.equipo ? <small> · {j.equipo}</small> : null}</span>
          <span className={`${ui.badge} ${datos.faltas_max > 0 && j.faltas >= datos.faltas_max ? ui.error : ui.aviso}`}>{j.faltas}</span>
        </li>)}</ul>}
      </section>
    </div>
  </div>;
}
