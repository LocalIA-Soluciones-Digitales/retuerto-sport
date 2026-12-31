'use client';

import { useRef } from 'react';
import { CalendarRange, CircleCheck, CircleCheckBig, Clock, Globe, Hourglass, Phone, UserX } from 'lucide-react';
import { enMadrid, etiquetaLarga, hhmm } from '@/lib/gestion/calendario';
import { diaMadrid } from '@/lib/gestion/formato';
import { useAltoDisponible } from '../calendario/alto-disponible';
import { INICIALES } from '../calendario/mini-calendario';
import ui from '../ui.module.css';
import { horas, porcentaje, type Ocupacion } from './metricas';
import type { Bloqueo, Cita, EstadoCita, TipoCita } from './tipos';
import styles from './agenda.module.css';

const ESTADO: Record<EstadoCita, { txt: string; tono: string; Icono: typeof Clock }> = {
  pendiente: { txt: 'Por confirmar', tono: ui.aviso!, Icono: Hourglass },
  confirmada: { txt: 'Confirmada', tono: ui.ok!, Icono: CircleCheck },
  realizada: { txt: 'Realizada', tono: ui.info!, Icono: CircleCheckBig },
  no_presentado: { txt: 'No vino', tono: ui.error!, Icono: UserX },
  cancelada: { txt: 'Cancelada', tono: ui.neutro!, Icono: UserX },
};

export function EstadoBadge({ estado }: { estado: EstadoCita }) {
  const e = ESTADO[estado];
  return <span className={`${ui.badge} ${e.tono}`}><e.Icono size={12} aria-hidden />{e.txt}</span>;
}

/* ---------- Resumen del periodo visible ---------- */

export function Resumen({ total, tipos, citas, periodo }: { total: Ocupacion; tipos: TipoCita[]; citas: Cita[]; periodo: string }) {
  const pct = porcentaje(total);
  const porTipo = tipos.map(t => ({ ...t, n: citas.filter(c => c.tipo_id === t.id).length })).filter(t => t.n > 0);
  const sinTipo = citas.filter(c => !c.tipo_id || !tipos.some(t => t.id === c.tipo_id)).length;
  const libre = Math.max(0, total.disponible - total.ocupado);
  const hechas = citas.filter(c => c.estado === 'realizada').length;
  return <div className={styles.franja} aria-label={`Resumen de ${periodo}`}>
    <div>
      <span className={styles.tileLabel}>Citas</span>
      <span className={styles.franjaValor}>{total.citas}<small>{total.pendientes ? `${total.pendientes} por confirmar`
        : !total.citas ? 'sin citas' : hechas === total.citas ? 'todas hechas' : hechas ? `${hechas} hechas` : 'confirmadas'}</small></span>
    </div>
    <div>
      <span className={styles.tileLabel}>Ocupación</span>
      <span className={styles.franjaValor}>{pct == null ? '—' : `${Math.round(pct * 100)} %`}<small>{total.disponible ? `${horas(total.ocupado)} de ${horas(total.disponible)}` : 'sin horario'}</small></span>
      <span className={styles.medidor} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct == null ? 0 : Math.round(pct * 100)} aria-label="Ocupación del horario">
        <i style={{ width: `${(pct ?? 0) * 100}%` }} />
      </span>
    </div>
    <div>
      <span className={styles.tileLabel}>Huecos libres</span>
      <span className={styles.franjaValor}>{total.disponible ? horas(libre) : '—'}<small>para nuevas citas</small></span>
    </div>
    <div>
      <span className={styles.tileLabel}>Por tipo</span>
      {total.citas ? <>
        <span className={styles.apilada} role="img" aria-label={[...porTipo.map(t => `${t.nombre}: ${t.n}`), ...(sinTipo ? [`Sin tipo: ${sinTipo}`] : [])].join(', ')}>
          {porTipo.map(t => <i key={t.id} style={{ flexGrow: t.n, background: t.color }} title={`${t.nombre}: ${t.n}`} />)}
          {sinTipo > 0 && <i style={{ flexGrow: sinTipo, background: '#9aa0a6' }} title={`Sin tipo: ${sinTipo}`} />}
        </span>
        <span className={styles.tileNota}>{[...porTipo.map(t => `${t.nombre} ${t.n}`), ...(sinTipo ? [`Sin tipo ${sinTipo}`] : [])].join(' · ')}</span>
      </> : <span className={styles.tileNota}>Sin citas en {periodo}</span>}
    </div>
  </div>;
}

/* ---------- Lista de citas por día ---------- */

export function ListaCitas({ dias, porDia, bloqueos, nombreFisio, multi, onAbrir, compacta }: {
  dias: string[]; porDia: Map<string, Cita[]>; bloqueos: Bloqueo[]; nombreFisio: (id: string) => string; multi: boolean;
  onAbrir: (id: string) => void; compacta?: boolean;
}) {
  const hoy = diaMadrid();
  return <div className={styles.lista}>
    {dias.map(d => {
      const citas = porDia.get(d) ?? [];
      const bloq = bloqueos.filter(b => enMadrid(b.inicio).dia === d);
      const items = [...citas.map(c => ({ t: c.inicio, c })), ...bloq.map(b => ({ t: b.inicio, b }))].sort((a, b) => a.t.localeCompare(b.t));
      return <section key={d} className={styles.listaDia} data-hoy={d === hoy || undefined}>
        {dias.length > 1 && <h3 className={styles.listaCab}>
          <span>{etiquetaLarga(d)}</span>
          {d === hoy && <span className={`${ui.badge} ${ui.error}`}>Hoy</span>}
          <small>{citas.length ? `${citas.length} ${citas.length === 1 ? 'cita' : 'citas'}` : ''}</small>
        </h3>}
        {items.length === 0 ? <p className={styles.listaVacia}>Sin citas</p> : <ul>
          {items.map(x => 'c' in x && x.c ? <li key={x.c.id}>
            <button type="button" className={styles.item} style={{ ['--color' as string]: x.c.color }} onClick={() => onAbrir(x.c!.id)} data-estado={x.c.estado}>
              <span className={styles.itemHora}><b>{hhmm(enMadrid(x.c.inicio).min)}</b><span>{hhmm(enMadrid(x.c.fin).min)}</span></span>
              <span className={styles.itemCuerpo}>
                <strong>{x.c.titulo ?? 'Cita'}</strong>
                <span className={styles.itemMeta}>{[x.c.tipo, x.c.equipo, multi ? nombreFisio(x.c.staff_id) : null].filter(Boolean).join(' · ') || 'Cita'}</span>
                {!compacta && <span className={styles.itemBadges}>
                  <EstadoBadge estado={x.c.estado} />
                  {x.c.origen === 'portal' && <span className={`${ui.badge} ${ui.info}`}><Globe size={12} aria-hidden />Web</span>}
                  {x.c.telefono && <span className={styles.itemTel}><Phone size={12} aria-hidden />{x.c.telefono}</span>}
                </span>}
              </span>
            </button>
          </li> : 'b' in x && x.b ? <li key={x.b.id}>
            <div className={styles.itemBloqueo}>
              <span className={styles.itemHora}><b>{hhmm(enMadrid(x.b.inicio).min)}</b><span>{hhmm(enMadrid(x.b.fin).min)}</span></span>
              <span className={styles.itemCuerpo}><strong>{x.b.equipo ? `Reservado: ${x.b.equipo}` : x.b.motivo || 'No disponible'}</strong>
                {x.b.equipo && x.b.motivo && <span className={styles.itemMeta}>{x.b.motivo}</span>}</span>
            </div>
          </li> : null)}
        </ul>}
      </section>;
    })}
  </div>;
}

/* ---------- Vista mensual ---------- */

export function VistaMes({ dias, mes, seleccionado, porDia, ocupacion, onElegir, onAbrirDia, onAbrirCita }: {
  dias: string[]; mes: string; seleccionado: string; porDia: Map<string, Cita[]>; ocupacion: Map<string, Ocupacion>;
  onElegir: (d: string) => void; onAbrirDia: (d: string) => void; onAbrirCita: (id: string) => void;
}) {
  const hoy = diaMadrid();
  const marco = useRef<HTMLDivElement>(null);
  const disponible = useAltoDisponible(marco, 48);
  // Las semanas se reparten el alto de la pantalla; con poco sitio se enseñan menos citas por día.
  const fila = disponible == null ? null : Math.min(150, Math.max(64, Math.floor((disponible - 40) / (dias.length / 7))));
  const max = fila == null ? 3 : Math.max(1, Math.min(4, Math.floor((fila - 70) / 22)));
  return <div ref={marco} className={styles.mes} role="grid" aria-label="Mes">
    <div className={styles.mesCab} role="row">{INICIALES.map((l, i) => <span key={l} role="columnheader">
      <span className={styles.largo}>{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][i]}</span><span className={styles.corto}>{l}</span></span>)}</div>
    <div className={styles.mesRejilla} style={fila == null ? undefined : { gridAutoRows: `minmax(${fila}px, auto)` }}>
      {dias.map(d => {
        const citas = porDia.get(d) ?? [];
        const o = ocupacion.get(d);
        const pct = o ? porcentaje(o) : null;
        const fuera = d.slice(0, 7) !== mes.slice(0, 7);
        return <div key={d} role="gridcell" className={styles.celda} data-fuera={fuera || undefined} data-hoy={d === hoy || undefined}
          data-sel={d === seleccionado || undefined} data-cerrado={pct == null || undefined}
          onClick={() => onElegir(d)} onDoubleClick={() => onAbrirDia(d)}>
          <button type="button" className={styles.celdaNum} aria-pressed={d === seleccionado}
            aria-label={`${etiquetaLarga(d)}: ${citas.length ? `${citas.length} ${citas.length === 1 ? 'cita' : 'citas'}` : 'sin citas'}${pct != null ? `, ${Math.round(pct * 100)} % ocupado` : ''}`}
            onClick={e => { e.stopPropagation(); onElegir(d); }}>{Number(d.slice(8))}</button>
          {citas.length > 0 && <span className={styles.celdaTotal}>{citas.length}</span>}
          <ul className={styles.celdaCitas}>
            {citas.slice(0, max).map(c => <li key={c.id}>
              <button type="button" style={{ ['--color' as string]: c.color }} data-pendiente={c.estado === 'pendiente' || undefined}
                onClick={e => { e.stopPropagation(); onAbrirCita(c.id); }} title={`${hhmm(enMadrid(c.inicio).min)} ${c.titulo ?? 'Cita'}`}>
                <b>{hhmm(enMadrid(c.inicio).min)}</b> {c.titulo ?? 'Cita'}
              </button>
            </li>)}
            {citas.length > max && <li className={styles.mas}>+{citas.length - max} más</li>}
          </ul>
          <span className={styles.puntos} aria-hidden>{citas.slice(0, 4).map(c => <i key={c.id} style={{ background: c.color }} />)}</span>
          {pct != null && !fuera && <span className={styles.celdaBarra} title={`${Math.round(pct * 100)} % ocupado`} aria-hidden><i style={{ width: `${pct * 100}%` }} /></span>}
        </div>;
      })}
    </div>
  </div>;
}

export function PanelDia({ dia, children, acciones }: { dia: string; children: React.ReactNode; acciones?: React.ReactNode }) {
  return <aside className={styles.panelDia} aria-label={`Citas del ${etiquetaLarga(dia)}`}>
    <div className={styles.panelCab}>
      <h3><CalendarRange size={17} aria-hidden />{etiquetaLarga(dia)}</h3>
      {acciones && <div className={ui.actions}>{acciones}</div>}
    </div>
    {children}
  </aside>;
}
