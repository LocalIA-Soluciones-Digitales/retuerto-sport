'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Check, Dumbbell, Plus } from 'lucide-react';
import { accion, guardarRecurso, listarRecurso } from '@/lib/gestion/acciones';
import { aIso, aMinutos, etiquetaLarga, hhmm } from '@/lib/gestion/calendario';
import type { Opcion } from '@/lib/gestion/datos';
import { diaMadrid, fechaCorta, hora } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { Bloque, Botones, Tarjeta, Ventana } from '../ventana';
import styles from './vistas.module.css';

type Marca = 'presente' | 'falta' | 'justificada' | 'lesion' | 'tarde';
interface Entrenamiento { id: string; equipo_id: string; inicio: string; minutos: number; espacio_id: string | null; notas: string | null }
interface Fila { jugador_id: string; nombre: string; estado_medico: string; sesiones: number; presentes: number; faltas: number }

const MARCAS: [Marca, string, string][] = [
  ['presente', 'Presente', 'Sí'], ['tarde', 'Tarde', 'Tarde'], ['falta', 'Falta', 'Falta'],
  ['justificada', 'Falta justificada', 'Just.'], ['lesion', 'Lesionado', 'Lesión'],
];
const MEDICO: Record<string, [string, string] | undefined> = { recuperacion: ['En recuperación', ui.aviso!], lesionado: ['Lesionado', ui.error!] };

export function Asistencia({ equipos, espacios }: { equipos: Opcion[]; espacios: Opcion[] }) {
  const [equipo, setEquipo] = useState(equipos[0]?.id ?? '');
  const [sesiones, setSesiones] = useState<Entrenamiento[]>([]);
  const [sel, setSel] = useState('');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [marcas, setMarcas] = useState<Record<string, Marca>>({});
  const [sucio, setSucio] = useState(false);
  const [nueva, setNueva] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [cargando, empezar] = useTransition();
  const [guardando, empezarGuardar] = useTransition();

  const cargarEquipo = useCallback((id: string, elegir?: string) => empezar(async () => {
    const [ents, res] = await Promise.all([
      listarRecurso<Entrenamiento>('entrenamientos', { equipo_id: id }),
      accion<Fila[]>('retuerto_asistencia_resumen', { p_equipo_id: id }),
    ]);
    if (!ents.ok || !res.ok) setAviso({ tipo: 'error', texto: ents.error ?? res.error ?? 'No se han podido cargar los datos.' });
    const lista = ents.data ?? [];
    setSesiones(lista);
    setFilas(res.data ?? []);
    const finHoy = aIso(diaMadrid(), 24 * 60 - 1);
    setSel(elegir ?? (lista.find(e => e.inicio <= finHoy) ?? lista[lista.length - 1])?.id ?? '');
  }), []);

  const cargarMarcas = useCallback((id: string) => empezar(async () => {
    const r = await listarRecurso<{ jugador_id: string; estado: Marca }>('asistencia', { entrenamiento_id: id });
    setMarcas(Object.fromEntries((r.data ?? []).map(a => [a.jugador_id, a.estado])));
    setSucio(false);
  }), []);

  useEffect(() => { if (equipo) cargarEquipo(equipo); }, [equipo, cargarEquipo]);
  useEffect(() => { if (sel) cargarMarcas(sel); }, [sel, cargarMarcas]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  const marcar = (jugador: string, m: Marca) => { setMarcas(prev => ({ ...prev, [jugador]: m })); setSucio(true); };
  const todosPresentes = () => {
    setMarcas(prev => Object.fromEntries(filas.map(f => [f.jugador_id, prev[f.jugador_id] ?? (f.estado_medico === 'lesionado' ? 'lesion' : 'presente')])));
    setSucio(true);
  };
  const guardar = () => empezarGuardar(async () => {
    const r = await accion<number>('retuerto_asistencia_marcar', { p_entrenamiento_id: sel, p_marcas: marcas });
    if (!r.ok) return setAviso({ tipo: 'error', texto: r.error ?? 'No se ha podido guardar.' });
    setSucio(false);
    setAviso({ tipo: 'ok', texto: 'Asistencia guardada.' });
    const res = await accion<Fila[]>('retuerto_asistencia_resumen', { p_equipo_id: equipo });
    if (res.ok && res.data) setFilas(res.data);
  });

  if (!equipos.length) return <p className={ui.empty}>No tienes equipos asignados. Pide a coordinación que te añada al cuerpo técnico de tu equipo.</p>;

  const actual = sesiones.find(s => s.id === sel);
  const marcados = filas.filter(f => marcas[f.jugador_id]).length;
  const cambiar = (fn: () => void) => { if (sucio && !confirm('Hay cambios sin guardar. ¿Descartarlos?')) return; fn(); };

  return <div className={styles.vista}>
    <div className={styles.barra}>
      <label className={ui.field} style={{ minWidth: 220 }}>
        <span className={ui.label}>Equipo</span>
        <select className={ui.select} value={equipo} onChange={e => { const v = e.target.value; cambiar(() => setEquipo(v)); }}>
          {equipos.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select>
      </label>
      <button className={`${ui.btnSec} ${ui.small}`} onClick={() => setNueva(true)}><Plus size={16} aria-hidden />Nuevo entrenamiento</button>
    </div>

    <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Pasar lista {cargando && <span className={styles.cargando} aria-label="Cargando" />}</h2>
      {sesiones.length
        ? <div className={styles.sesiones} role="group" aria-label="Entrenamiento">
          {sesiones.map(s => <button key={s.id} aria-pressed={s.id === sel} onClick={() => cambiar(() => setSel(s.id))}>
            <strong>{fechaCorta(s.inicio)}</strong>
            <small>{hora(s.inicio)} · {s.minutos} min{s.espacio_id ? ` · ${espacios.find(e => e.id === s.espacio_id)?.label ?? ''}` : ''}</small>
          </button>)}
        </div>
        : !cargando && <p className={ui.empty}>Aún no hay entrenamientos. Crea el primero para pasar lista.</p>}

      {actual && (filas.length
        ? <>
          <ul className={styles.lista}>
            {filas.map(f => {
              const medico = MEDICO[f.estado_medico];
              return <li key={f.jugador_id} className={styles.fila}>
                <span className={styles.nombre}>{f.nombre}{medico && <span className={`${ui.badge} ${medico[1]}`}>{medico[0]}</span>}</span>
                <span className={styles.marcas} role="group" aria-label={`Asistencia de ${f.nombre}`}>
                  {MARCAS.map(([m, largo, corto]) => <button key={m} type="button" data-estado={m} aria-pressed={marcas[f.jugador_id] === m}
                    aria-label={largo} title={largo} onClick={() => marcar(f.jugador_id, m)}>{corto}</button>)}
                </span>
              </li>;
            })}
          </ul>
          <div className={styles.pie}>
            <span className={ui.muted}>{marcados} de {filas.length} marcados{sucio && ' · sin guardar'}</span>
            <span className={ui.actions}>
              <button className={`${ui.btnSec} ${ui.small}`} onClick={todosPresentes}><Check size={16} aria-hidden />Resto presentes</button>
              <button className={ui.btn} onClick={guardar} disabled={guardando || !sucio}>{guardando ? 'Guardando…' : 'Guardar asistencia'}</button>
            </span>
          </div>
        </>
        : !cargando && <p className={ui.empty}>Este equipo no tiene jugadores activos.</p>)}
    </section>

    {filas.length > 0 && <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Resumen de la temporada</h2>
      <div className={ui.tableWrap}>
        <table className={ui.table}>
          <thead><tr><th>Jugador</th><th className={ui.num}>Sesiones</th><th className={ui.num}>Presente</th><th className={ui.num}>Faltas</th><th className={ui.num}>Asistencia</th></tr></thead>
          <tbody>{filas.map(f => {
            const pct = f.sesiones ? Math.round((f.presentes / f.sesiones) * 100) : null;
            return <tr key={f.jugador_id}>
              <td className={ui.strong}>{f.nombre}{MEDICO[f.estado_medico] && <> <span className={`${ui.badge} ${MEDICO[f.estado_medico]![1]}`}>{MEDICO[f.estado_medico]![0]}</span></>}</td>
              <td className={ui.num} data-label="Sesiones">{f.sesiones}</td>
              <td className={ui.num} data-label="Presente">{f.presentes}</td>
              <td className={ui.num} data-label="Faltas">{f.faltas}</td>
              <td className={ui.num} data-label="Asistencia">{pct == null ? '—' : <span className={`${ui.badge} ${pct >= 80 ? ui.ok : pct >= 60 ? ui.aviso : ui.error}`}>{pct}%</span>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className={ui.help}>Cuentan como presentes las marcas «Sí» y «Tarde». El estado médico lo actualiza fisioterapia; no se muestra el detalle de la lesión.</p>
    </section>}

    {aviso && <p className={`${styles.toast} ${aviso.tipo === 'error' ? ui.alert : ui.success}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}

    {nueva && <NuevoEntrenamiento equipo={equipo} nombreEquipo={equipos.find(e => e.id === equipo)?.label} espacios={espacios} cerrar={() => setNueva(false)}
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
