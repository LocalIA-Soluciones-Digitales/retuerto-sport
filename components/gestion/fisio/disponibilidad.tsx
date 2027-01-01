'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CalendarOff, Clock, Globe, Plus, Users } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { euros, fechaCorta } from '@/lib/gestion/formato';
import { enMadrid, hhmm } from '@/lib/gestion/calendario';
import { RECURSOS, type ClaveRecurso } from '@/lib/gestion/recursos';
import type { Fila } from '../campos';
import { Formulario } from '../formulario';
import ui from '../ui.module.css';
import styles from './disponibilidad.module.css';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const min = (h: unknown) => { const [a, b] = String(h ?? '0:0').split(':').map(Number); return a! * 60 + (b ?? 0); };
const horas = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;

type Edicion = { clave: ClaveRecurso; fila: Fila | null; fijos?: Record<string, unknown> };

/** Horario semanal, bloqueos y tipos de cita de fisioterapia, en una sola vista editable. */
export function Disponibilidad({ horario, bloqueos, tipos, opciones, puedeEscribir, hoy }: {
  horario: Fila[]; bloqueos: Fila[]; tipos: Fila[]; opciones: Opciones; puedeEscribir: boolean; hoy: string;
}) {
  const router = useRouter();
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [pasados, setPasados] = useState(false);
  const fisios = opciones.fisios ?? [];
  const equipos = Object.fromEntries((opciones.equipos ?? []).map(o => [o.id, o.label]));
  const proximos = bloqueos.filter(b => String(b.fin) >= hoy).sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
  const viejos = bloqueos.filter(b => String(b.fin) < hoy).sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)));
  const abrir = (clave: ClaveRecurso, fila: Fila | null, fijos?: Record<string, unknown>) => puedeEscribir || fila ? setEdicion({ clave, fila, fijos }) : undefined;

  return <div className={styles.vista}>
    <section className={styles.bloque}>
      <div className={styles.cab}><h2><Clock size={16} aria-hidden />Horario semanal</h2>
        <p>Las familias solo piden cita dentro de estas franjas. Tú puedes poner citas a cualquier hora desde la agenda.</p></div>
      {(fisios.length ? fisios : [{ id: '', label: 'Fisio' }]).map(f => {
        const suyas = horario.filter(h => !f.id || h.staff_id === f.id);
        const total = suyas.reduce((s, h) => s + Math.max(0, min(h.hasta) - min(h.desde)), 0);
        return <div key={f.id} className={styles.fisio}>
          <div className={styles.fisioCab}><strong>{f.label}</strong><span>{horas(total)} a la semana</span></div>
          <div className={styles.semana}>{DIAS.map((d, i) => {
            const franjas = suyas.filter(h => Number(h.dia_semana) === i + 1).sort((a, b) => min(a.desde) - min(b.desde));
            return <div key={d} className={styles.dia} data-libre={!franjas.length || undefined}>
              <span className={styles.diaNombre}>{d.slice(0, 3)}</span>
              {franjas.map(h => <button key={String(h.id)} type="button" className={styles.franja} onClick={() => abrir('fisio_horario', h)}
                style={{ ['--ini' as string]: (min(h.desde) - 480) / 840, ['--fin' as string]: (min(h.hasta) - 480) / 840 }}>
                {String(h.desde).slice(0, 5)}–{String(h.hasta).slice(0, 5)}
              </button>)}
              {!franjas.length && <span className={styles.cerrado}>Sin atención</span>}
              {puedeEscribir && f.id && <button type="button" className={styles.mas} onClick={() => abrir('fisio_horario', null, { staff_id: f.id, dia_semana: String(i + 1) })} aria-label={`Añadir franja el ${d.toLowerCase()}`}><Plus size={14} aria-hidden /></button>}
            </div>;
          })}</div>
        </div>;
      })}
    </section>

    <div className={styles.dos}>
      <section className={styles.bloque}>
        <div className={styles.cab}><h2><CalendarOff size={16} aria-hidden />Bloqueos y reservas <small>{proximos.length} {proximos.length === 1 ? 'próximo' : 'próximos'}</small></h2>
          {puedeEscribir && <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => abrir('fisio_bloqueos', null, fisios.length === 1 ? { staff_id: fisios[0]!.id } : {})}><Plus size={15} aria-hidden />Bloqueo</button>}</div>
        <p className={styles.ayuda}>Sin equipo: nadie puede pedir cita (vacaciones, partidos…). Con equipo: el hueco solo lo ven las familias de ese equipo.</p>
        {proximos.length ? <ul className={styles.bloqueos}>{proximos.map(b => <Bloqueo key={String(b.id)} b={b} equipo={b.equipo_id ? equipos[String(b.equipo_id)] : undefined}
          fisio={fisios.length > 1 ? fisios.find(f => f.id === b.staff_id)?.label : undefined} abrir={() => abrir('fisio_bloqueos', b)} />)}</ul>
          : <p className={ui.empty}>Sin bloqueos próximos.</p>}
        {viejos.length > 0 && <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setPasados(!pasados)}>{pasados ? 'Ocultar' : 'Ver'} {viejos.length} pasados</button>}
        {pasados && <ul className={styles.bloqueos} data-pasados="">{viejos.map(b => <Bloqueo key={String(b.id)} b={b} equipo={b.equipo_id ? equipos[String(b.equipo_id)] : undefined} abrir={() => abrir('fisio_bloqueos', b)} />)}</ul>}
      </section>

      <section className={styles.bloque}>
        <div className={styles.cab}><h2>Tipos de cita <small>{tipos.length}</small></h2>
          {puedeEscribir && <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => abrir('fisio_tipos', null)}><Plus size={15} aria-hidden />Tipo</button>}</div>
        {tipos.length ? <ul className={styles.tipos}>{[...tipos].sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0)).map(t => <li key={String(t.id)}>
          <button type="button" className={styles.tipo} style={{ ['--color' as string]: String(t.color ?? '#7a1f3d') }} onClick={() => abrir('fisio_tipos', t)} data-inactivo={!t.activo || undefined}>
            <strong>{String(t.nombre)}</strong>
            <span className={styles.tipoDatos}>
              <span><Clock size={13} aria-hidden />{String(t.minutos)} min</span>
              <span>{t.precio_centimos ? euros(Number(t.precio_centimos)) : 'Gratis'}</span>
              {t.reservable_online ? <span className={styles.online}><Globe size={13} aria-hidden />Online</span> : <span>Solo panel</span>}
              {!t.activo && <span className={`${ui.badge} ${ui.neutro}`}>Inactivo</span>}
            </span>
          </button>
        </li>)}</ul> : <p className={ui.empty}>Crea al menos un tipo de cita (p. ej. Valoración, 30 min).</p>}
      </section>
    </div>

    {edicion && <Formulario recurso={RECURSOS[edicion.clave]} fila={edicion.fila} fijos={edicion.fijos} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
  </div>;
}

function Bloqueo({ b, equipo, fisio, abrir }: { b: Fila; equipo?: string; fisio?: string; abrir: () => void }) {
  const i = enMadrid(String(b.inicio)), f = enMadrid(String(b.fin));
  const mismoDia = i.dia === f.dia;
  const d = new Date(`${i.dia}T12:00:00Z`);
  return <li>
    <button type="button" className={styles.bloqueo} onClick={abrir} data-equipo={equipo ? '' : undefined}>
      <span className={styles.fecha}><b>{d.getUTCDate()}</b>{new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' }).format(d).replace('.', '')}</span>
      <span className={styles.bloqueoTexto}>
        <strong>{equipo ? <><Users size={13} aria-hidden /> Reservado: {equipo}</> : String(b.motivo || 'No disponible')}</strong>
        <small>{mismoDia ? `${hhmm(i.min)}–${hhmm(f.min)}` : `Hasta el ${fechaCorta(f.dia)}`}{equipo && b.motivo ? ` · ${String(b.motivo)}` : ''}{fisio ? ` · ${fisio}` : ''}</small>
      </span>
    </button>
  </li>;
}
