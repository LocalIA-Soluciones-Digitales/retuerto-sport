'use client';

import { useMemo, useState } from 'react';
import { CreditCard, Info, TriangleAlert, Wallet, CircleCheck } from 'lucide-react';
import { diaMadrid, euros, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';

interface Cargo { id: string; concepto: string; importe_centimos: number; vence: string | null; jugador: string | null }

/** Pide a /api/pagos/checkout la sesión de Stripe y redirige. Devuelve un error legible si no se puede. */
export async function irAPagar(ids: string[]): Promise<{ error?: string; inactivo?: boolean }> {
  const res = await fetch('/api/pagos/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids }) });
  const cuerpo = await res.json().catch(() => ({})) as { url?: string; error?: string };
  if (res.ok && cuerpo.url) {
    window.location.assign(cuerpo.url);
    return {};
  }
  return { error: cuerpo.error ?? 'No se ha podido iniciar el pago.', inactivo: res.status === 503 };
}

export function PagarPendientes({ cargos, instrucciones, demo = false }: { cargos: Cargo[]; instrucciones: string; demo?: boolean }) {
  const [elegidos, setElegidos] = useState(() => new Set(cargos.map(c => c.id)));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [inactivo, setInactivo] = useState(false);
  const hoy = diaMadrid();
  const total = useMemo(() => cargos.filter(c => elegidos.has(c.id)).reduce((s, c) => s + c.importe_centimos, 0), [cargos, elegidos]);

  const totalPendiente = cargos.reduce((s, c) => s + c.importe_centimos, 0);
  const vencidos = cargos.filter(c => c.vence && c.vence < hoy).length;
  const todos = cargos.length > 0 && cargos.every(c => elegidos.has(c.id));
  const alternar = (id: string) => setElegidos(prev => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const [simulado, setSimulado] = useState(false);
  const pagar = async () => {
    if (demo) { setSimulado(true); return; }
    setEnviando(true); setError('');
    const r = await irAPagar([...elegidos]);
    if (r.error) { setError(r.error); setInactivo(Boolean(r.inactivo)); setEnviando(false); }
  };

  return <section className={ui.section} aria-labelledby="pendientes">
    <div className={styles.saldo}>
      <Wallet size={29} aria-hidden />
      <div><h2 id="pendientes">Total pendiente</h2><strong>{euros(totalPendiente)}</strong><span>{cargos.length} {cargos.length === 1 ? 'pago pendiente' : 'pagos pendientes'}{vencidos > 0 && ` · ${vencidos} vencidos`}</span></div>
    </div>
    <div className={styles.listaCabecera}><h3>Selecciona los pagos</h3><button type="button" className={styles.enlaceBoton} onClick={() => setElegidos(todos ? new Set() : new Set(cargos.map(c => c.id)))}>{todos ? 'Quitar selección' : 'Seleccionar todos'}</button></div>
    <div className={ui.list}>{cargos.map(c => <label key={c.id} className={styles.cargo} data-seleccionado={elegidos.has(c.id) || undefined} data-vencido={Boolean(c.vence && c.vence < hoy) || undefined}>
      <input type="checkbox" checked={elegidos.has(c.id)} onChange={() => alternar(c.id)} />
      <div>
        <strong>{c.concepto}</strong>
        <span className={c.vence && c.vence < hoy ? styles.vencido : undefined}>{c.vence ? `${c.vence < hoy ? 'Venció' : 'Vence'} el ${fecha(c.vence)}` : 'Sin fecha límite'}</span>
      </div>
      <span className={styles.importe}>{euros(c.importe_centimos)}</span>
    </label>)}</div>
    <div className={styles.resumen}>
      <span className={styles.totalElegido}><small>{elegidos.size} {elegidos.size === 1 ? 'pago seleccionado' : 'pagos seleccionados'}</small><strong className={styles.precio}>{euros(total)}</strong></span>
      <button className={ui.btn} onClick={pagar} disabled={!elegidos.size || enviando}><CreditCard size={17} aria-hidden />{enviando ? 'Abriendo el pago…' : demo ? 'Simular pago' : 'Pagar online'}</button>
    </div>
    {simulado && <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />Pago de demostración: no se ha realizado ningún cargo.</p>}
    {error && <p className={inactivo ? ui.notice : ui.alert} role="alert">{inactivo ? <Info size={18} aria-hidden /> : <TriangleAlert size={18} aria-hidden />}
      {inactivo ? 'El pago online todavía no está activo. Puedes pagar en el club, como se explica abajo.' : error}</p>}
    {instrucciones && <p className={ui.notice}><Info size={18} aria-hidden /><span><strong>Otras formas de pago.</strong> {instrucciones}</span></p>}
  </section>;
}

/** Botón «Pagar ahora» para un solo cargo recién creado (lotería, tienda, eventos). */
export function PagarAhora({ cargoId, etiqueta = 'Pagar ahora' }: { cargoId: string; etiqueta?: string }) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  return <span className={ui.actions}>
    <button className={ui.btn} disabled={enviando} onClick={async () => {
      setEnviando(true);
      const r = await irAPagar([cargoId]);
      if (r.error) { setAviso(r.inactivo ? 'El pago online todavía no está activo: puedes pagarlo en el club (mira Pagos).' : r.error); setEnviando(false); }
    }}><CreditCard size={17} aria-hidden />{enviando ? 'Abriendo…' : etiqueta}</button>
    {aviso && <span className={ui.help} role="status">{aviso}</span>}
  </span>;
}
