'use client';

import { useState } from 'react';
import { CreditCard, Info, TriangleAlert, Wallet, CircleCheck, History, CalendarClock, ReceiptText, Filter } from 'lucide-react';
import { diaMadrid, euros, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import styles from './portal.module.css';
import { Progreso, ResumenGestion, ResultadoGestion } from './flujo';

import type { CargoPortal } from './datos';

const METODO: Record<string, string> = { online: 'Online', efectivo: 'Efectivo', transferencia: 'Transferencia', remesa: 'Recibo domiciliado', bizum: 'Bizum', tarjeta: 'Tarjeta' };
const ORIGEN: Record<string, string> = { cuota: 'Cuotas', socio: 'Socios', evento: 'Eventos', fisio: 'Fisioterapia', tienda: 'Tienda', loteria: 'Lotería' };
const origen = (c: CargoPortal) => ORIGEN[c.origen] ?? c.origen.replace(/_/g, ' ');
const totalCargos = (lista: CargoPortal[]) => lista.reduce((total,c) => total + c.importe_centimos, 0);
const mesPago = (c: CargoPortal) => c.pagado_at && Number.isFinite(Date.parse(c.pagado_at)) ? diaMadrid(new Date(c.pagado_at.length === 10 ? c.pagado_at + 'T12:00:00Z' : c.pagado_at)).slice(0,7) : '';
const nombreMes = (mes: string) => mes ? new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }).format(new Date(mes + '-01T12:00:00Z')) : 'Fecha no disponible';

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

export function PagosPanel({ cargos, instrucciones, demo = false }: { cargos: CargoPortal[]; instrucciones: string; demo?: boolean }) {
  const pendientes = cargos.filter(c => c.estado === 'pendiente');
  const pagados = cargos.filter(c => c.estado === 'pagado');
  const [vista, setVista] = useState<'pendientes' | 'historial'>(pendientes.length ? 'pendientes' : 'historial');
  const [persona, setPersona] = useState('');
  const [tipo, setTipo] = useState('');
  const [elegidos, setElegidos] = useState(() => new Set(pendientes.map(c => c.id)));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [inactivo, setInactivo] = useState(false);
  const [simulado, setSimulado] = useState<number | null>(null);
  const [revisar, setRevisar] = useState(false);
  const hoy = diaMadrid();
  const vencidos = pendientes.filter(c => c.vence && c.vence < hoy);
  const personas = [...new Set(cargos.map(c => c.jugador).filter((x): x is string => !!x))].sort();
  const tipos = [...new Set(cargos.map(c => c.origen))].sort();
  const visibles = (vista === 'pendientes' ? pendientes : pagados).filter(c => (!persona || (persona === '__familia' ? !c.jugador : c.jugador === persona)) && (!tipo || c.origen === tipo));
  const seleccionados = vista === 'pendientes' ? visibles.filter(c => elegidos.has(c.id)) : [];
  const todos = visibles.length > 0 && visibles.every(c => elegidos.has(c.id));
  const total = totalCargos(seleccionados);
  const limpiarAviso = () => { setSimulado(null); setError(''); setRevisar(false); };
  const alternar = (id: string) => {
    limpiarAviso();
    setElegidos(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const alternarTodos = () => {
    limpiarAviso();
    setElegidos(prev => { const n = new Set(prev); for (const c of visibles) { if (todos) n.delete(c.id); else n.add(c.id); } return n; });
  };
  const cambiarVista = (v: 'pendientes' | 'historial') => { setVista(v); limpiarAviso(); };
  const pagar = async () => {
    if (!seleccionados.length || enviando) return;
    if (demo) { setSimulado(total); return; }
    setEnviando(true); setError('');
    try {
      // La selección que se envía coincide siempre con los cargos visibles y pendientes.
      const r = await irAPagar(seleccionados.map(c => c.id));
      if (r.error) { setError(r.error); setInactivo(Boolean(r.inactivo)); setEnviando(false); }
    } catch { setError('No se ha podido abrir el pago. Inténtalo de nuevo.'); setInactivo(false); setEnviando(false); }
  };
  const meses = [...new Set(visibles.map(mesPago))].sort((a,b) => b.localeCompare(a));
  return <div className={styles.cartera}>
    <div className={styles.carteraResumen}>
      <section className={styles.carteraSaldo}>
        <div><Wallet size={23} aria-hidden /><span>Total pendiente de la familia</span></div>
        <strong>{euros(totalCargos(pendientes))}</strong>
        <span>{pendientes.length} {pendientes.length === 1 ? 'cargo pendiente' : 'cargos pendientes'}</span>
        {vencidos.length > 0 && <span className={styles.carteraVencidos}><CalendarClock size={16} aria-hidden />{vencidos.length} {vencidos.length === 1 ? 'vencido' : 'vencidos'} · {euros(totalCargos(vencidos))}</span>}
      </section>
      <section className={styles.carteraPagado}>
        <CircleCheck size={23} aria-hidden /><div><span>Total de pagos registrados</span><strong>{euros(totalCargos(pagados))}</strong><small>{pagados.length} {pagados.length === 1 ? 'pago realizado' : 'pagos realizados'}</small></div>
      </section>
    </div>
    <div className={styles.pestanas} role="group" aria-label="Estado de los pagos">
      <button type="button" disabled={enviando} aria-pressed={vista === 'pendientes'} onClick={() => cambiarVista('pendientes')}><Wallet size={18} aria-hidden />Pendientes <span>{pendientes.length}</span></button>
      <button type="button" disabled={enviando} aria-pressed={vista === 'historial'} onClick={() => cambiarVista('historial')}><History size={18} aria-hidden />Historial <span>{pagados.length}</span></button>
    </div>
    <div className={styles.carteraFiltros} aria-label="Filtros de pagos">
      <Filter size={19} aria-hidden />
      <label><span>Jugador</span><select className={ui.select} value={persona} disabled={enviando} onChange={e => { setPersona(e.target.value); limpiarAviso(); }}><option value="">Toda la familia</option>{personas.map(p => <option key={p} value={p}>{p}</option>)}{cargos.some(c => !c.jugador) && <option value="__familia">Cargos familiares</option>}</select></label>
      <label><span>Concepto</span><select className={ui.select} value={tipo} disabled={enviando} onChange={e => { setTipo(e.target.value); limpiarAviso(); }}><option value="">Todos los conceptos</option>{tipos.map(t => <option value={t} key={t}>{ORIGEN[t] ?? t.replace(/_/g,' ')}</option>)}</select></label>
      {(persona || tipo) && <button className={styles.enlaceBoton} disabled={enviando} onClick={() => { setPersona(''); setTipo(''); limpiarAviso(); }}>Quitar filtros</button>}
    </div>
    {vista === 'pendientes' ? <section className={styles.carteraLista} aria-labelledby="pendientes-lista">
      <div className={styles.listaCabecera}><h2 id="pendientes-lista">Pagos pendientes</h2>{visibles.length > 0 && !revisar && simulado == null && <button type="button" className={styles.enlaceBoton} disabled={enviando} onClick={alternarTodos}>{todos ? 'Quitar selección' : 'Seleccionar todos'}</button>}</div>
      {pendientes.length > 0 && <Progreso pasos={['Elegir pagos', 'Revisar', demo ? 'Simulación' : 'Pasarela de pago']} actual={revisar ? 1 : 0} terminado={simulado != null} />}
      {simulado != null ? <ResultadoGestion titulo="¡Simulación finalizada!" detalle="No se ha realizado ningún cargo. Los pagos de ejemplo no cambian de estado." datos={[{ etiqueta: 'Importe', valor: euros(simulado) }]}>
        <button className={ui.btn} onClick={limpiarAviso}>Volver a mis pagos</button>
      </ResultadoGestion> : revisar && seleccionados.length ? <ResumenGestion titulo="Revisa los pagos seleccionados" datos={[...seleccionados.map((c,i) => ({ etiqueta: (i+1) + '. ' + c.concepto, valor: euros(c.importe_centimos) })), { etiqueta: 'Total a pagar', valor: euros(total) }]}>
        <p className={ui.help}>{demo ? 'Solo es una simulación.' : 'Continuarás a la pasarela de pago segura. El pago todavía no se ha realizado.'}</p>
        <div className={ui.actions}><button className={ui.btnSec} disabled={enviando} onClick={limpiarAviso}>Atrás</button><button className={ui.btn} onClick={pagar} disabled={enviando}><CreditCard size={19} aria-hidden />{enviando ? 'Abriendo el pago…' : demo ? 'Simular pago' : 'Ir al pago'}</button></div>
      </ResumenGestion> : visibles.length ? <>
      <div className={styles.carteraCargos}>{[...visibles].sort((a,b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999')).map(c => <label key={c.id} className={styles.carteraCargo} data-seleccionado={elegidos.has(c.id) || undefined} data-vencido={Boolean(c.vence && c.vence < hoy) || undefined}>
        <input type="checkbox" checked={elegidos.has(c.id)} disabled={enviando} onChange={() => alternar(c.id)} />
        <span className={styles.carteraConcepto}><small>{origen(c)} · {c.jugador ?? 'Familia'}</small><strong>{c.concepto}</strong><span>{c.vence ? `${c.vence < hoy ? 'Venció' : 'Vence'} el ${fecha(c.vence)}` : 'Sin fecha límite'}</span></span>
        <strong className={styles.carteraImporte}>{euros(c.importe_centimos)}</strong>
      </label>)}</div>
      <div className={styles.carteraCheckout} data-barra-fija>
        <div><small>{seleccionados.length} {seleccionados.length === 1 ? 'pago seleccionado' : 'pagos seleccionados'}{(persona || tipo) && ' de esta vista'}</small><strong>{euros(total)}</strong></div>
        <button className={ui.btn} onClick={() => { setError(''); setRevisar(true); }} disabled={!seleccionados.length || enviando}><CreditCard size={19} aria-hidden />Revisar pago</button>
      </div>
      </> : <div className={styles.vacioNotificaciones}><CircleCheck size={30} aria-hidden /><strong>{pendientes.length ? 'No hay cargos que coincidan con los filtros' : '¡Estáis al día!'}</strong><p>{pendientes.length ? 'Prueba a quitar los filtros.' : 'No tienes pagos pendientes con el club.'}</p></div>}
      {error && <p className={inactivo ? ui.notice : ui.alert} role="alert">{inactivo ? <Info size={18} aria-hidden /> : <TriangleAlert size={18} aria-hidden />}{inactivo ? 'El pago online todavía no está activo. Consulta las otras formas de pago.' : error}</p>}
      {instrucciones && <p className={ui.notice}><Info size={18} aria-hidden /><span><strong>Otras formas de pago.</strong> {instrucciones}</span></p>}
    </section> : <section className={styles.carteraLista} aria-labelledby="historial">
      <div className={styles.listaCabecera}><h2 id="historial">Historial de pagos</h2><span className={styles.historialTotal}>{euros(totalCargos(visibles))} · {visibles.length} {visibles.length === 1 ? 'pago' : 'pagos'}</span></div>
      {visibles.length ? meses.map(m => {
        const lista = visibles.filter(c => mesPago(c) === m).sort((a,b) => (b.pagado_at ?? '').localeCompare(a.pagado_at ?? ''));
        return <section className={styles.historialMes} key={m}><h3>{nombreMes(m)} <span>{euros(totalCargos(lista))}</span></h3>
          <ul className={styles.historialFilas}>{lista.map(c => <li key={c.id}><span className={styles.historialIcono}><ReceiptText size={21} aria-hidden /></span><span className={styles.carteraConcepto}><small>{origen(c)} · {c.jugador ?? 'Familia'}</small><strong>{c.concepto}</strong><span>{c.pagado_at ? fecha(c.pagado_at) : 'Sin fecha registrada'}{c.metodo ? ' · ' + (METODO[c.metodo] ?? c.metodo) : ''}</span></span><span className={styles.historialImporte}><strong>{euros(c.importe_centimos)}</strong><small><CheckIcon /> Pagado</small></span></li>)}</ul>
        </section>;
      }) : <div className={styles.vacioNotificaciones}><History size={30} aria-hidden /><strong>{pagados.length ? 'No hay pagos que coincidan con los filtros' : 'Todavía no hay pagos registrados'}</strong></div>}
    </section>}
  </div>;
}
function CheckIcon() { return <CircleCheck size={13} aria-hidden />; }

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
