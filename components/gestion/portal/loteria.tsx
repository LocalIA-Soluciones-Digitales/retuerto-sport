'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleCheck, TriangleAlert, Ticket } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';

export interface Sorteo {
  id: string; nombre: string; numero: string; fecha_sorteo: string; formato: 'decimo' | 'participacion';
  precio_centimos: number; juega_centimos: number; max_por_compra: number; disponibles: number;
}

const OTRA = '__otra__';

export function CompraLoteria({ sorteo: s, personas, demo = false }: { sorteo: Sorteo; personas: string[]; demo?: boolean }) {
  const router = useRouter();
  const maximo = Math.min(s.max_por_compra, s.disponibles);
  const [cantidad, setCantidad] = useState(Math.min(1, maximo));
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState(personas[0] ?? OTRA);
  const [otra, setOtra] = useState('');
  const para = elegida === OTRA ? otra.trim() : elegida;
  const [compra, setCompra] = useState<{ cargo_id: string; importe_centimos: number; para: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const unidad = s.formato === 'decimo' ? ['décimo', 'décimos'] : ['participación', 'participaciones'];

  const reservar = () => empezar(async () => {
    if (!para) return setError('Indica para quién es la reserva.');
    if (demo) { setError(''); setCompra({ cargo_id: 'demo', importe_centimos: cantidad * s.precio_centimos, para }); return; }
    const r = await accion<{ cargo_id: string; importe_centimos: number; para: string }>('retuerto_portal_comprar_loteria', { p_sorteo_id: s.id, p_unidades: cantidad, p_para: para });
    if (!r.ok) return setError(r.error ?? 'No se ha podido hacer la reserva.');
    setError('');
    setCompra(r.data ?? null);
    router.refresh();
  });

  return <article className={styles.loteriaCard}>
    <div className={styles.billete}>
    <div className={styles.filaEntre}>
      <h3><Ticket size={21} aria-hidden />{s.nombre}</h3>
      <span className={ui.muted} style={{ fontSize: 14 }}>Sorteo el {fecha(s.fecha_sorteo)}</span>
    </div>
    <div className={styles.numero} aria-label={`Número ${s.numero.split('').join(' ')}`}>{s.numero}</div>
    <dl className={styles.datos}>
      <div><dt>Precio</dt><dd>{euros(s.precio_centimos)}</dd></div>
      <div><dt>Juega</dt><dd>{euros(s.juega_centimos)}</dd></div>
      <div><dt>Quedan</dt><dd>{s.disponibles}</dd></div>
    </dl>
    </div>
    {compra ? <div className={ui.section}>
      <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />Reservadas {cantidad} {cantidad === 1 ? unidad[0] : unidad[1]} para {compra.para} ({euros(compra.importe_centimos)}). {demo ? 'Reserva ficticia, no se ha enviado al club.' : 'Recógelas y págalas en el club.'}</p>
      <div className={ui.actions}>
        <button className={ui.btnSec} onClick={() => setCompra(null)}>Reservar para otra persona</button>
        <Link className={ui.btnGhost} href={demo ? "/mi-club-demo/pagos" : "/mi-club/pagos"}>Ver lo pendiente</Link>
      </div>
    </div> : maximo < 1 ? <p className={ui.notice}>Agotado. Pregunta en el club por si quedan devoluciones.</p> : <>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`para-${s.id}`}>¿Para quién?</label>
        <select id={`para-${s.id}`} className={ui.select} value={elegida} onChange={e => setElegida(e.target.value)}>
          {personas.map(p => <option key={p} value={p}>{p}</option>)}
          <option value={OTRA}>Otra persona…</option>
        </select>
      </div>
      {elegida === OTRA && <div className={ui.field}>
        <label className={ui.label} htmlFor={`otra-${s.id}`}>Nombre de la persona</label>
        <input id={`otra-${s.id}`} className={ui.input} value={otra} onChange={e => setOtra(e.target.value)} maxLength={80} autoComplete="off" placeholder={demo ? "Usa un nombre ficticio" : "P. ej. la abuela, un vecino…"} />
      </div>}
      <div className={styles.compraCantidad}>
        <div><span className={ui.label}>Cantidad</span><div className={styles.stepper} role="group" aria-label={`Cantidad de ${unidad[1]}`}>
          <button type="button" onClick={() => setCantidad(c => Math.max(1, c - 1))} disabled={cantidad <= 1} aria-label="Una menos">−</button>
          <output aria-live="polite">{cantidad}</output>
          <button type="button" onClick={() => setCantidad(c => Math.min(maximo, c + 1))} disabled={cantidad >= maximo} aria-label="Una más">+</button>
        </div></div>
        <div className={styles.totalLoteria}><span>Total de la reserva</span><strong className={styles.precio}>{euros(cantidad * s.precio_centimos)}</strong></div>
      </div>
      <button className={ui.btn} onClick={reservar} disabled={pendiente || !para}>{pendiente ? 'Reservando…' : `Reservar ${cantidad} ${cantidad === 1 ? unidad[0] : unidad[1]}`}</button>
      <p className={ui.help}>Máximo {s.max_por_compra} por reserva. El pago, en el club al recogerlas.</p>
    </>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
  </article>;
}
