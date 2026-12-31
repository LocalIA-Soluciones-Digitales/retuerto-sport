'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, TriangleAlert } from 'lucide-react';
import { huecosPortal } from '@/lib/gestion/acciones';
import { diaMadrid, fechaCorta, hora, lunesDe, madridAIso, sumarDias } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './fisio-calendario.module.css';

export interface Hueco { staff_id: string; fisio: string; inicio: string; fin: string }
type Vista = 'mes' | 'semana';

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' });
const fMesCorto = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' });
const fDiaLargo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const comoFecha = (d: string) => new Date(d + 'T12:00:00Z');
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const primeroDeMes = (d: string) => d.slice(0, 8) + '01';
const mesSiguiente = (d: string) => primeroDeMes(sumarDias(primeroDeMes(d), 32));
const rango = (desde: string, n: number) => Array.from({ length: n }, (_, i) => sumarDias(desde, i));

/** Semanas completas (de lunes a domingo) que cubren el mes de `d`. */
function diasDelMes(d: string) {
  const inicio = lunesDe(primeroDeMes(d));
  const ultimo = sumarDias(mesSiguiente(d), -1);
  const semanas = lunesDe(ultimo) === sumarDias(inicio, 21) ? 4 : lunesDe(ultimo) === sumarDias(inicio, 28) ? 5 : 6;
  return rango(inicio, semanas * 7);
}

function huecosDemo(dias: string[], minutos: number): Record<string, Hueco[]> {
  return Object.fromEntries(dias.map(d => [d, comoFecha(d).getUTCDay() % 6 === 0 ? [] : ['16:00', '16:30', '17:30', '18:00', '19:00'].map(h => {
    const inicio = madridAIso(`${d}T${h}`);
    return { staff_id: 'demo-fisio', fisio: 'Fisio de ejemplo', inicio, fin: new Date(Date.parse(inicio) + minutos * 60000).toISOString() };
  })]));
}

/** Agrupa por hora en punto: [['09', [09:30, 09:45]], ['10', […]]]. */
function porHora(huecos: Hueco[]) {
  const m = new Map<string, Hueco[]>();
  for (const h of huecos) { const k = hora(h.inicio).slice(0, 2); m.set(k, [...(m.get(k) ?? []), h]); }
  return m;
}

interface Props {
  jugador: string; tipo: string; minutos: number; diasMax: number; demo?: boolean;
  /** Cambia cuando hay que volver a pedir las horas (p. ej. si alguien ocupó el hueco). */
  recarga: number;
  elegido: Hueco | null; onElegir: (h: Hueco | null) => void;
}

/** Calendario de citas: el mes con los huecos de cada día o la semana en forma de agenda. */
export function CalendarioFisio({ jugador, tipo, minutos, diasMax, demo = false, recarga, elegido, onElegir }: Props) {
  const hoy = diaMadrid();
  const limite = sumarDias(hoy, diasMax);
  const [vista, setVista] = useState<Vista>('mes');
  const [dia, setDia] = useState(() => elegido ? diaMadrid(new Date(elegido.inicio)) : '');
  // A final de mes se abre ya el siguiente, si su cuadrícula incluye hoy.
  const [ancla, setAncla] = useState(() => dia || (lunesDe(mesSiguiente(hoy)) <= hoy ? mesSiguiente(hoy) : hoy));
  const [fisio, setFisio] = useState('');
  const [intento, setIntento] = useState(0);
  // Las horas se guardan con la consulta que las pidió: si cambia, dejan de valer.
  const clave = `${jugador}|${tipo}|${recarga}`;
  const [datos, setDatos] = useState<{ clave: string; dias: Record<string, Hueco[]> }>({ clave, dias: {} });
  const [fallo, setFallo] = useState<{ clave: string; texto: string } | null>(null);
  const cargados = datos.clave === clave ? datos.dias : null;

  const visibles = useMemo(() => vista === 'mes' ? diasDelMes(ancla) : rango(lunesDe(ancla), 7), [vista, ancla]);
  const reservable = (d: string) => d >= hoy && d <= limite;
  const faltan = visibles.filter(d => reservable(d) && !cargados?.[d]).join(',');
  const errorCarga = fallo?.clave === `${clave}|${faltan}` ? fallo.texto : '';

  useEffect(() => {
    if (!faltan) return;
    let vigente = true;
    const dias = faltan.split(',');
    const guardar = (nuevos: Record<string, Hueco[]>) => setDatos(prev => ({ clave, dias: prev.clave === clave ? { ...prev.dias, ...nuevos } : nuevos }));
    (async () => {
      const r = demo ? { ok: true, data: huecosDemo(dias, minutos), error: undefined } : await huecosPortal(dias, tipo, jugador).catch(() => ({ ok: false, data: undefined, error: undefined }));
      if (!vigente) return;
      if (r.ok && r.data) { setFallo(null); guardar(r.data); }
      else setFallo({ clave: `${clave}|${faltan}`, texto: r.error ?? 'No se han podido cargar las horas.' });
    })();
    return () => { vigente = false; };
  }, [faltan, clave, tipo, jugador, minutos, demo, intento]);

  const fisios = [...new Map(Object.values(cargados ?? {}).flat().map(h => [h.staff_id, h.fisio])).entries()];
  const filtro = fisios.some(([id]) => id === fisio) ? fisio : '';
  /** Horas libres de un día, una por hora aunque la tengan varios fisios; undefined si aún no se saben. */
  const libres = (d: string): Hueco[] | undefined => {
    if (!reservable(d)) return [];
    const todos = cargados?.[d];
    if (!todos) return undefined;
    const vistos = new Set<string>();
    return todos.filter(h => (!filtro || h.staff_id === filtro) && !vistos.has(h.inicio) && !!vistos.add(h.inicio));
  };
  const cargando = !!faltan && !errorCarga;
  // Sin día elegido se enseña el primero con sitio, para que las horas se vean sin tocar nada.
  const diaVisto = dia || (faltan ? '' : visibles.find(d => libres(d)?.length) ?? '');
  const horasDia = diaVisto ? libres(diaVisto) : undefined;

  const mover = (a: string) => { setAncla(a); setDia(''); onElegir(null); };
  const cambiarVista = (v: Vista) => {
    if (v === vista) return;
    setAncla(diaVisto || (visibles.includes(hoy) ? hoy : ancla));
    setVista(v);
  };
  const elegirDia = (d: string) => { if (d === dia) return; setDia(d); onElegir(null); };
  const elegirHora = (d: string, h: Hueco) => { setDia(d); onElegir(h); };

  const primero = visibles[0]!, ultimo = visibles[visibles.length - 1]!;
  const mesAnterior = primeroDeMes(sumarDias(primeroDeMes(ancla), -1));
  const hayAntes = vista === 'mes' ? mesSiguiente(mesAnterior) > hoy : primero > hoy;
  const hayDespues = ultimo < limite;
  const m1 = comoFecha(primero), m2 = comoFecha(ultimo);
  const titulo = vista === 'mes' ? `${mayuscula(fMes.format(comoFecha(ancla)))} ${ancla.slice(0, 4)}`
    : primero.slice(0, 7) === ultimo.slice(0, 7) ? `${m1.getUTCDate()} – ${m2.getUTCDate()} ${fMes.format(m2)}`
    : `${m1.getUTCDate()} ${fMesCorto.format(m1)} – ${m2.getUTCDate()} ${fMesCorto.format(m2)}`;

  const botonHora = (d: string, h: Hueco, columna?: number) => <button key={h.staff_id + h.inicio} type="button" className={styles.hora} style={columna ? { gridColumn: columna } : undefined}
    aria-label={`${fechaCorta(d)}, ${hora(h.inicio)}`} aria-pressed={elegido?.inicio === h.inicio && elegido.staff_id === h.staff_id} onClick={() => elegirHora(d, h)}>{hora(h.inicio)}</button>;

  const agendaDia = () => {
    if (!diaVisto) return <p className={styles.ayuda}>{cargando ? 'Buscando horas libres…' : errorCarga ? 'No se pudo consultar la disponibilidad.' : hayDespues ? `No quedan horas libres. Mira ${vista === 'mes' ? 'el mes' : 'la semana'} siguiente.` : 'No quedan horas libres en estas fechas.'}</p>;
    if (!horasDia) return <p className={styles.ayuda}>Buscando horas libres…</p>;
    if (!horasDia.length) return <p className={styles.ayuda}>No quedan horas libres este día. Prueba con otro.</p>;
    return <div className={styles.franjas}>{[...porHora(horasDia)].map(([h, lista]) => <div key={h} className={styles.franja}>
      <span className={styles.franjaHora}>{h} h</span>
      <div className={styles.franjaHuecos}>{lista.map(x => botonHora(diaVisto, x, Math.floor(+hora(x.inicio).slice(3) / 15) + 1))}</div>
    </div>)}</div>;
  };

  const agendaSemana = () => {
    const columnas = visibles.map(d => ({ d, horas: libres(d) }));
    const vacia = columnas.every(c => !c.horas?.length);
    // Cada día enseña sus horas seguidas desde arriba: alineadas por hora, mañanas y tardes dejaban la semana casi en blanco.
    return <div className={styles.semana} tabIndex={0} role="group" aria-label="Horas libres de la semana">
      <div className={styles.semanaCabecera}>{visibles.map((d, i) => <div key={d} data-hoy={d === hoy || undefined} data-fuera={!reservable(d) || undefined}>
        <small>{d === hoy ? 'hoy' : DIAS[i]}</small><strong>{comoFecha(d).getUTCDate()}</strong>
      </div>)}</div>
      {vacia ? <p className={styles.semanaVacia}>{cargando ? 'Buscando horas libres…' : errorCarga ? 'No se pudo consultar la disponibilidad.' : hayDespues ? 'No quedan horas libres esta semana. Mira la siguiente.' : 'No quedan horas libres esta semana.'}</p>
        : <div className={styles.semanaHoras}>{columnas.map(c => <div key={c.d} data-fuera={!reservable(c.d) || undefined}>
          {c.horas?.length ? c.horas.map(h => botonHora(c.d, h)) : <span aria-hidden>{c.horas ? '–' : '···'}</span>}
        </div>)}</div>}
    </div>;
  };

  return <div className={styles.calendario} aria-busy={cargando}>
    <div className={styles.barra}>
      <div className={styles.titulo}>
        <button type="button" aria-label={vista === 'mes' ? 'Mes anterior' : 'Semana anterior'} disabled={!hayAntes} onClick={() => mover(vista === 'mes' ? mesAnterior : sumarDias(primero, -7))}><ChevronLeft size={19} aria-hidden /></button>
        <strong aria-live="polite">{titulo}</strong>
        <button type="button" aria-label={vista === 'mes' ? 'Mes siguiente' : 'Semana siguiente'} disabled={!hayDespues} onClick={() => mover(vista === 'mes' ? mesSiguiente(ancla) : sumarDias(primero, 7))}><ChevronRight size={19} aria-hidden /></button>
      </div>
      <div className={styles.vistas} role="group" aria-label="Vista del calendario">
        {(['mes', 'semana'] as const).map(v => <button key={v} type="button" aria-pressed={vista === v} onClick={() => cambiarVista(v)}>{mayuscula(v)}</button>)}
      </div>
    </div>
    {fisios.length > 1 && <label className={styles.filtro}><span>Fisio</span>
      <select value={filtro} onChange={e => { setFisio(e.target.value); onElegir(null); }}><option value="">Cualquiera</option>{fisios.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select>
    </label>}
    {errorCarga && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{errorCarga} <button type="button" className={styles.reintentar} onClick={() => { setFallo(null); setIntento(n => n + 1); }}>Reintentar</button></p>}
    {vista === 'mes' ? <div className={styles.mes}>
      <div className={styles.mesDias}>
        {DIAS.map(d => <span key={d} className={styles.cabecera} aria-hidden>{d}</span>)}
        {visibles.map(d => {
          const n = libres(d)?.length;
          const dentro = reservable(d);
          const f = comoFecha(d);
          return <button key={d} type="button" className={styles.dia} disabled={!dentro || n === 0} aria-pressed={diaVisto === d}
            data-hoy={d === hoy || undefined} data-otro={d.slice(0, 7) !== ancla.slice(0, 7) || undefined} data-fuera={!dentro || undefined}
            aria-label={`${fDiaLargo.format(f)}${!dentro ? '' : n === undefined ? '' : n === 0 ? ', sin horas libres' : `, ${n} ${n === 1 ? 'hora libre' : 'horas libres'}`}`} onClick={() => elegirDia(d)}>
            <strong>{f.getUTCDate()}</strong>
            <small>{!dentro ? '' : n === undefined ? (cargando ? '···' : '') : n === 0 ? '–' : <>{n}<i> {n === 1 ? 'libre' : 'libres'}</i></>}</small>
          </button>;
        })}
      </div>
      <div className={styles.panelDia}>
        <div className={styles.panelTitulo}><Clock size={16} aria-hidden /><strong>{diaVisto ? mayuscula(fDiaLargo.format(comoFecha(diaVisto))) : 'Horas libres'}</strong></div>
        {agendaDia()}
      </div>
    </div> : agendaSemana()}
    <p className={styles.nota}><CalendarDays size={14} aria-hidden />Se puede reservar hasta el {fDiaLargo.format(comoFecha(limite))}.</p>
  </div>;
}
