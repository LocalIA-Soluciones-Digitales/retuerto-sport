'use client';

import { CalendarRange, CircleCheck, CircleCheckBig, Clock, Globe, Hourglass, Phone, UserX } from 'lucide-react';
import { enMadrid, etiquetaLarga, hhmm } from '@/lib/gestion/calendario';
import { diaMadrid } from '@/lib/gestion/formato';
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
  return <div className={styles.resumen2} aria-label={`Resumen de ${periodo}`}>
    <div className={styles.tile}>
      <span className={styles.tileLabel}>Citas</span>
      <strong className={styles.tileValor}>{total.citas}</strong>
      <span className={styles.tileNota}>{total.pendientes ? <span className={`${ui.badge} ${ui.aviso}`}><Hourglass size={12} aria-hidden />{total.pendientes} por confirmar</span>
        : !total.citas ? 'Sin citas' : hechas === total.citas ? 'Todas hechas' : hechas ? `${hechas} hechas · resto confirmadas` : 'Todas confirmadas'}</span>
    </div>
    <div className={`${styles.tile} ${styles.tileHero}`}>
      <span className={styles.tileLabel}>Ocupación</span>
      <strong className={styles.tileValor}>{pct == null ? '—' : `${Math.round(pct * 100)} %`}</strong>
      <span className={styles.medidor} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct == null ? 0 : Math.round(pct * 100)} aria-label="Ocupación del horario">
        <i style={{ width: `${(pct ?? 0) * 100}%` }} />
      </span>
      <span className={styles.tileNota}>{total.disponible ? `${horas(total.ocupado)} de ${horas(total.disponible)} de atención` : 'Sin horario de atención'}</span>
    </div>
    <div className={styles.tile}>
      <span className={styles.tileLabel}>Tiempo libre</span>
      <strong className={styles.tileValor}>{total.disponible ? horas(libre) : '—'}</strong>
      <span className={styles.tileNota}>Huecos para nuevas citas</span>
    </div>
    <div className={styles.tile}>
      <span className={styles.tileLabel}>Por tipo</span>
      {total.citas ? <>
        <span className={styles.apilada} aria-hidden>
          {porTipo.map(t => <i key={t.id} style={{ flexGrow: t.n, background: t.color }} title={`${t.nombre}: ${t.n}`} />)}
          {sinTipo > 0 && <i style={{ flexGrow: sinTipo, background: '#9aa0a6' }} title={`Sin tipo: ${sinTipo}`} />}
        </span>
        <ul className={styles.tipos}>
          {porTipo.map(t => <li key={t.id}><i className={ui.dot} style={{ background: t.color }} />{t.nombre}<b>{t.n}</b></li>)}
          {sinTipo > 0 && <li><i className={ui.dot} style={{ background: '#9aa0a6' }} />Sin tipo<b>{sinTipo}</b></li>}
        </ul>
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
  return <div className={styles.mes} role="grid" aria-label="Mes">
    <div className={styles.mesCab} role="row">{INICIALES.map((l, i) => <span key={l} role="columnheader">
      <span className={styles.largo}>{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][i]}</span><span className={styles.corto}>{l}</span></span>)}</div>
    <div className={styles.mesRejilla}>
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
            {citas.slice(0, 3).map(c => <li key={c.id}>
              <button type="button" style={{ ['--color' as string]: c.color }} data-pendiente={c.estado === 'pendiente' || undefined}
                onClick={e => { e.stopPropagation(); onAbrirCita(c.id); }} title={`${hhmm(enMadrid(c.inicio).min)} ${c.titulo ?? 'Cita'}`}>
                <b>{hhmm(enMadrid(c.inicio).min)}</b> {c.titulo ?? 'Cita'}
              </button>
            </li>)}
            {citas.length > 3 && <li className={styles.mas}>+{citas.length - 3} más</li>}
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
