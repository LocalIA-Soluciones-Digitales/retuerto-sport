'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { TriangleAlert, Ticket } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';
import { Progreso, ResumenGestion, ResultadoGestion } from './flujo';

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
  const [revisar, setRevisar] = useState(false);
  const [elegida, setElegida] = useState(personas[0] ?? OTRA);
  const [otra, setOtra] = useState('');
  const para = elegida === OTRA ? otra.trim() : elegida;
  const [compra, setCompra] = useState<{ cargo_id: string; importe_centimos: number; para: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const unidad = s.formato === 'decimo' ? ['décimo', 'décimos'] : ['participación', 'participaciones'];

  const reservar = () => empezar(async () => {
    if (!para || cantidad < 1 || cantidad > maximo) return setError('Revisa el nombre y la cantidad disponible.');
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
    {(maximo > 0 || compra) && <Progreso pasos={['Elegir', 'Revisar', 'Reservada']} actual={revisar ? 1 : 0} terminado={!!compra} />}
    {compra ? <ResultadoGestion titulo={demo ? '¡Reserva simulada!' : '¡Reserva registrada!'} detalle={demo ? 'No se ha enviado ninguna reserva al club.' : 'Recoge y paga las participaciones o décimos en el club.'} datos={[{ etiqueta: 'A nombre de', valor: compra.para }, { etiqueta: 'Cantidad', valor: cantidad + ' ' + (cantidad === 1 ? unidad[0] : unidad[1]) }, { etiqueta: 'Total', valor: euros(compra.importe_centimos) }]}>
      <button className={ui.btn} onClick={() => { setCompra(null); setRevisar(false); setCantidad(Math.min(1, maximo)); }}>Reservar para otra persona</button>
      <Link className={ui.btnSec} href={demo ? "/mi-club-demo/pagos" : "/mi-club/pagos"}>Ver pagos pendientes</Link>
    </ResultadoGestion> : maximo < 1 ? <p className={ui.notice}>Agotado. Pregunta en el club por si quedan devoluciones.</p> : revisar ?
      <ResumenGestion titulo="Revisa tu reserva" datos={[{ etiqueta: 'Número', valor: s.numero }, { etiqueta: 'A nombre de', valor: para }, { etiqueta: 'Cantidad', valor: cantidad + ' ' + (cantidad === 1 ? unidad[0] : unidad[1]) }, { etiqueta: 'Total', valor: euros(cantidad * s.precio_centimos) }]}>
        <p className={ui.help}>El pago se realiza en el club al recoger la reserva.</p>
        <div className={ui.actions}><button className={ui.btnSec} disabled={pendiente} onClick={() => { setRevisar(false); setError(''); }}>Atrás</button><button className={ui.btn} disabled={pendiente || cantidad > maximo} onClick={reservar}>{pendiente ? 'Reservando…' : demo ? 'Simular reserva' : 'Confirmar reserva'}</button></div>
      </ResumenGestion> : <>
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
      <button className={ui.btn} onClick={() => { setError(''); setRevisar(true); }} disabled={!para || cantidad > maximo}>Revisar reserva</button>
      <p className={ui.help}>Máximo {s.max_por_compra} por reserva. El pago, en el club al recogerlas.</p>
    </>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
  </article>;
}
