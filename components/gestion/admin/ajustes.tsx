'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { accion } from '@/lib/gestion/acciones';
import { fechaHora } from '@/lib/gestion/formato';
import { conColor } from '../color';
import ls from '../listas.module.css';
import ui from '../ui.module.css';
import s from './admin.module.css';

export interface Ajuste { clave: string; valor: unknown; descripcion: string | null; updated_at: string | null }

type Tipo = 'temporada' | 'entero' | 'si_no' | 'texto';
interface Conocido { etiqueta: string; tipo: Tipo; ayuda: string; defecto: unknown; min?: number; max?: number; sufijo?: string }

/** Ajustes que usa la aplicación. El resto se muestra sin editar. */
export const CONOCIDOS: Record<string, Conocido> = {
  temporada: { etiqueta: 'Temporada en curso', tipo: 'temporada', ayuda: 'Formato 2026-2027. Se usa por defecto en cuotas, presupuesto y equipos.', defecto: '2026-2027' },
  'fisio.antelacion_horas': { etiqueta: 'Antelación mínima para pedir cita', tipo: 'entero', ayuda: 'Las familias no pueden reservar un hueco que empiece antes.', defecto: 2, min: 0, max: 168, sufijo: 'horas' },
  'fisio.dias_max': { etiqueta: 'Días que se pueden reservar por delante', tipo: 'entero', ayuda: 'Hasta cuántos días vista ven huecos las familias.', defecto: 30, min: 1, max: 180, sufijo: 'días' },
  'fisio.horas_cancelacion': { etiqueta: 'Cancelación de citas por la familia', tipo: 'entero', ayuda: 'Con menos antelación tendrán que llamar al club.', defecto: 24, min: 0, max: 168, sufijo: 'horas antes' },
  'fisio.confirmacion_automatica': { etiqueta: 'Confirmar solas las citas del portal', tipo: 'si_no', ayuda: 'Si lo desactivas, el fisio confirma cada cita a mano desde su agenda.', defecto: true },
  'fisio.max_citas_activas': { etiqueta: 'Citas activas a la vez por jugador', tipo: 'entero', ayuda: 'Hasta que no pase su cita no puede coger otra. 0 = sin límite.', defecto: 1, min: 0, max: 10, sufijo: 'citas' },
  'fisio.faltas_max': { etiqueta: 'Faltas sin avisar antes de bloquear la reserva', tipo: 'entero', ayuda: 'Con estas faltas la familia ya no reserva desde Mi club: la cita la pide su entrenador. 0 = desactivado.', defecto: 2, min: 0, max: 10, sufijo: 'faltas' },
  'fisio.faltas_dias': { etiqueta: 'Periodo en el que cuentan las faltas', tipo: 'entero', ayuda: 'Las faltas más antiguas se olvidan solas.', defecto: 60, min: 7, max: 365, sufijo: 'días' },
  'pagos.instrucciones': { etiqueta: 'Instrucciones de pago para las familias', tipo: 'texto', ayuda: 'Aparece en «Mi club» › Pagos, junto a los cargos pendientes.', defecto: '' },
};

const COLOR = { General: '#b4102f', Fisioterapia: '#0e7f8c', Pagos: '#157a43' } as const;
const NOTA = { General: 'Vale para todo el panel', Fisioterapia: 'Cómo piden cita las familias', Pagos: 'Lo que leen las familias' } as const;
const GRUPOS = [['General', ['temporada']], ['Fisioterapia', ['fisio.antelacion_horas', 'fisio.dias_max', 'fisio.horas_cancelacion', 'fisio.confirmacion_automatica', 'fisio.max_citas_activas', 'fisio.faltas_max', 'fisio.faltas_dias']], ['Pagos', ['pagos.instrucciones']]] as const;

export function Ajustes({ ajustes }: { ajustes: Ajuste[] }) {
  const porClave = Object.fromEntries(ajustes.map(a => [a.clave, a]));
  const otros = ajustes.filter(a => !(a.clave in CONOCIDOS));
  return <>
    {GRUPOS.map(([grupo, claves]) => <section key={grupo} className={ui.section}>
      <div className={ls.grupo} style={conColor(COLOR[grupo])}>
        <div className={ls.grupoCab}><h3>{grupo}</h3><small>{NOTA[grupo]}</small></div>
        {claves.map(c => <Fila key={c} clave={c} def={CONOCIDOS[c]!} actual={porClave[c]} />)}
      </div>
    </section>)}
    {otros.length > 0 && <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Otros ajustes</h2>
      <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr><th scope="col">Clave</th><th scope="col">Valor</th><th scope="col">Para qué</th></tr></thead>
        <tbody>{otros.map(a => <tr key={a.clave}><td><code>{a.clave}</code></td><td data-label="Valor"><code>{JSON.stringify(a.valor)}</code></td><td data-label="Para qué">{a.descripcion ?? '—'}</td></tr>)}</tbody>
      </table></div>
    </section>}
  </>;
}

function Fila({ clave, def, actual }: { clave: string; def: Conocido; actual?: Ajuste }) {
  const router = useRouter();
  const inicial = actual ? actual.valor : def.defecto;
  const [valor, setValor] = useState<unknown>(inicial);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const cambiado = JSON.stringify(valor) !== JSON.stringify(inicial);
  const id = `aj-${clave.replace(/\W/g, '-')}`;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    let v = valor;
    if (def.tipo === 'temporada') {
      const t = String(v).trim();
      const m = /^(\d{4})-(\d{4})$/.exec(t);
      if (!m || Number(m[2]) !== Number(m[1]) + 1) { setMsg({ ok: false, texto: 'Escribe la temporada como 2026-2027.' }); return; }
      v = t;
    }
    if (def.tipo === 'entero') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < (def.min ?? 0) || n > (def.max ?? 9999)) { setMsg({ ok: false, texto: `Debe ser un número entero entre ${def.min ?? 0} y ${def.max ?? 9999}.` }); return; }
      v = n;
    }
    if (def.tipo === 'texto') v = String(v).trim();
    iniciar(async () => {
      const res = await accion('retuerto_ajustes_guardar', { p_clave: clave, p_valor: v });
      setMsg(res.ok ? { ok: true, texto: 'Guardado.' } : { ok: false, texto: res.error ?? 'No se pudo guardar.' });
      if (res.ok) { setValor(v); router.refresh(); }
    });
  };

  return <form onSubmit={guardar} className={s.ajuste} data-texto={def.tipo === 'texto' || undefined}>
    <div><label htmlFor={id}>{def.etiqueta}</label>
      <p>{def.ayuda}</p><small>{actual?.updated_at ? `Último cambio: ${fechaHora(actual.updated_at)}` : actual ? '' : 'Valor por defecto, nunca cambiado'}</small></div>
    <div className={s.control}>
      {def.tipo === 'si_no' ? <label className={ui.check}><input id={id} type="checkbox" checked={valor === true} onChange={e => setValor(e.target.checked)} /> {valor === true ? 'Activado' : 'Desactivado'}</label>
        : def.tipo === 'texto' ? <textarea id={id} className={ui.textarea} rows={3} style={{ flex: '1 1 320px' }} value={String(valor ?? '')} onChange={e => setValor(e.target.value)} />
        : <><input id={id} className={ui.input} style={{ width: def.tipo === 'entero' ? 110 : 150 }} inputMode={def.tipo === 'entero' ? 'numeric' : 'text'}
          type={def.tipo === 'entero' ? 'number' : 'text'} min={def.min} max={def.max} value={String(valor ?? '')} onChange={e => setValor(e.target.value)} />
          {def.sufijo && <span className={ui.muted}>{def.sufijo}</span>}</>}
      {(cambiado || pendiente) && <button type="submit" className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar'}</button>}
      {msg && !cambiado && <span className={msg.ok ? s.bien : s.mal} role="status">{msg.texto}</span>}
      {msg && cambiado && !msg.ok && <span className={s.mal} role="alert">{msg.texto}</span>}
    </div>
  </form>;
}
