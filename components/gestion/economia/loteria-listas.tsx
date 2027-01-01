'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronRight, MessageCircle, PackageCheck, Pencil, Plus, Trophy, X } from 'lucide-react';
import { guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros, fecha, fechaCorta } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import { diasEntre, telefonoWhatsapp } from './apuntes';
import { cuentaTalonario, haceDias, otroNumero, situacionDe, unidad, type EstadoPedido, type Pedido, type ResumenSorteo, type Situacion, type Talonario } from './loteria';
import s from './loteria.module.css';

const n = (x: number, uno: string, varios: string) => `${x.toLocaleString('es-ES', { useGrouping: 'always' })} ${x === 1 ? uno : varios}`;
const METODOS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['bizum', 'Bizum'], ['tarjeta', 'Tarjeta']] as const;
const nombreCorto = (v: string) => v.replace(/^Familia /, '');

/** Cambia de sorteo sin salir de la pestaña. */
export function ElegirSorteo({ sorteos, actual, tab }: { sorteos: { id: string; nombre: string; numero: string }[]; actual: string; tab: string }) {
  const router = useRouter();
  return <Desplegable etiqueta="Sorteo" valor={actual} cambiar={v => router.push(`/gestion/loteria?tab=${tab}&sorteo=${v}`)} opciones={sorteos.map(x => [x.id, `${x.nombre} · ${x.numero}`] as const)} />;
}

/** Alta de un sorteo desde cualquier pestaña; al guardar se abre el nuevo. */
export function AnadirSorteo() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  return <>
    <button type="button" className={ui.btn} onClick={() => setAbierto(true)}><Plus size={16} aria-hidden /> Añadir sorteo</button>
    {abierto && <Formulario recurso={RECURSOS.loteria_sorteos} fila={null} opciones={{}} puedeEscribir cerrar={() => setAbierto(false)}
      guardado={f => { setAbierto(false); router.push(`/gestion/loteria?tab=sorteos${f ? `&sorteo=${f.id}` : ''}`); router.refresh(); }} />}
  </>;
}

function Cajon({ titulo, cerrar, enviar, boton, pendiente, error, children }: {
  titulo: string; cerrar: () => void; enviar: () => void; boton: string; pendiente: boolean; error: string | null; children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cerrar]);
  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={e => { e.preventDefault(); enviar(); }}>
      <div className={ui.drawerHead}><h2>{titulo}</h2><button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button></div>
      <div className={ui.drawerBody}>{children}{error && <p className={ui.alert} role="alert">{error}</p>}</div>
      <div className={ui.drawerFoot}><button type="button" className={ui.btnSec} onClick={cerrar}>Cancelar</button><button type="submit" className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : boton}</button></div>
    </form>
  </div>;
}

/* ------------------------------------------------------------------ Talonarios */

const SITUACION: Record<Situacion, { titulo: string; nota: string; corto: string; color: string }> = {
  nada: { titulo: 'No han entregado dinero', nota: 'Reclamar', corto: 'Sin dinero', color: '#c62828' },
  parte: { titulo: 'Han entregado una parte', nota: 'Falta el resto', corto: 'En parte', color: '#b87708' },
  cerrar: { titulo: 'Cuentas cuadradas, por cerrar', nota: 'Solo falta marcarlos como liquidados', corto: 'Por cerrar', color: '#1763c6' },
  liquidado: { titulo: 'Liquidados', nota: 'Cerrados', corto: 'Liquidados', color: '#12803b' },
};
const SITUACIONES = Object.keys(SITUACION) as Situacion[];

export interface Contactos { equipos: Record<string, string>; telefonos: Record<string, string | null> }

export function Talonarios({ x, talonarios, contactos, opciones, puedeEscribir }: { x: ResumenSorteo; talonarios: Talonario[]; contactos: Contactos; opciones: Opciones; puedeEscribir: boolean }) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todos' | Situacion>('todos');
  const [equipo, setEquipo] = useState('');
  const [cerrados, setCerrados] = useState<Partial<Record<Situacion, boolean>>>({});
  const [edicion, setEdicion] = useState<Talonario | 'nuevo' | null>(null);
  const [liquidar, setLiquidar] = useState<Talonario | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const hoy = diaMadrid(), q = normal(buscar.trim()), precio = x.precio_centimos;
  const equipoDe = (t: Talonario) => contactos.equipos[t.jugador_id ?? ''] ?? '';
  const equipos = [...new Set(talonarios.map(equipoDe).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const base = talonarios.filter(t => (!equipo || equipoDe(t) === equipo) && (!q || normal(`${t.responsable} ${equipoDe(t)}`).includes(q)));
  const visibles = base.filter(t => ver === 'todos' || situacionDe(t, precio) === ver);
  const debe = (l: Talonario[]) => l.filter(t => !t.liquidado).reduce((a, t) => a + cuentaTalonario(t, precio).debe, 0);

  return <section className={ui.section} aria-label="Talonarios">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Responsable o equipo…" etiqueta="Buscar talonarios" />
      <Segmento etiqueta="Cómo están" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Todos', n: base.length },
        ...SITUACIONES.map(k => ({ valor: k, texto: SITUACION[k].corto, n: base.filter(t => situacionDe(t, precio) === k).length, tono: k === 'nada' ? 'critico' as const : undefined })).filter(o => o.n || ver === o.valor)]} />
      {equipos.length > 1 && <Desplegable etiqueta="Equipo" valor={equipo} cambiar={setEquipo} todos="Todos los equipos" opciones={equipos.map(e => [e, e] as const)} />}
      <div className={ls.fin}><span className={ls.resumen}>Faltan <b>{euros(debe(visibles))}</b></span>
        {puedeEscribir && <button type="button" className={ui.btn} onClick={() => setEdicion('nuevo')}><Plus size={16} aria-hidden /> Entregar talonario</button>}</div>
    </div>
    {hecho && <p className={`${ui.alert} ${ui.success}`} role="status">{hecho}</p>}
    {!visibles.length ? <p className={ui.empty}>{talonarios.length ? 'Ningún talonario coincide.' : 'No se ha entregado ningún talonario de este sorteo.'}</p> : <div className={ls.grupos}>{SITUACIONES.map(k => {
      const l = visibles.filter(t => situacionDe(t, precio) === k).sort((a, b) => cuentaTalonario(b, precio).debe - cuentaTalonario(a, precio).debe || a.entregado.localeCompare(b.entregado) || a.responsable.localeCompare(b.responsable, 'es'));
      if (!l.length) return null;
      const g = SITUACION[k], abierto = !(cerrados[k] ?? (k === 'liquidado' && ver === 'todos' && !q && !equipo && visibles.length > l.length));
      return <section key={k} className={ls.grupo} style={conColor(g.color)}>
        <button type="button" className={ls.grupoCab} aria-expanded={abierto} onClick={() => setCerrados(v => ({ ...v, [k]: abierto }))}>
          <ChevronRight size={18} className={ls.giro} aria-hidden /><strong>{g.titulo}</strong><small>{g.nota} · {n(l.length, 'talonario', 'talonarios')}</small>
          <span className={ls.total}>{k === 'liquidado' || k === 'cerrar' ? euros(l.reduce((a, t) => a + t.cobrado_centimos, 0)) : <>{euros(debe(l))} <small>por cobrar</small></>}</span>
        </button>
        {abierto && <ul className={ls.filas}>{l.map(t => {
          const c = cuentaTalonario(t, precio), wa = telefonoWhatsapp(contactos.telefonos[t.familia_id ?? ''] ?? null);
          const texto = `Hola: os escribimos del Retuerto Sport por el talonario de ${x.nombre} (nº ${x.numero}) a nombre de ${t.responsable}. De ${t.unidades} ${unidad(x.formato, t.unidades)}${t.devueltas ? `, con ${t.devueltas} devueltas` : ''}, falta por entregar ${euros(c.debe)}. Si os quedan papeletas sin vender, devolvédnoslas antes del sorteo (${fecha(x.fecha_sorteo)}). ¡Gracias!`;
          return <li key={t.id} className={`${ls.fila} ${s.talonario}`}>
            <span className={ls.quien}><Avatar nombre={t.responsable} /><span className={ls.texto}>
              <button type="button" onClick={() => setEdicion(t)}>{t.responsable}</button><small>{[equipoDe(t), `entregado ${haceDias(t.entregado, hoy)}`].filter(Boolean).join(' · ')}</small></span></span>
            <span className={s.papeletas}><b>{c.vendidas}</b><small>{t.devueltas ? `de ${t.unidades}, ${n(t.devueltas, 'devuelta', 'devueltas')}` : `de ${t.unidades}, sin devolver`}</small></span>
            <span className={s.pagado}><span className={ls.pista}><i style={{ width: `${c.total ? Math.min(100, (t.cobrado_centimos / c.total) * 100) : 100}%`, background: '#12803b' }} /></span><small>{euros(t.cobrado_centimos)} de {euros(c.total)}</small></span>
            <span className={ls.importe}>{t.liquidado ? (c.debe ? <span className={ls.menos}>−{euros(c.debe)}<small>cerrado con menos</small></span> : <span className={ls.mas}>Cerrado</span>) : <>{euros(c.debe)}<small>{c.sobra ? `sobran ${euros(c.sobra)}` : 'debe'}</small></>}</span>
            <span className={ls.acciones}>
              {!t.liquidado && puedeEscribir && <button type="button" className={ui.btnSec} onClick={() => { setHecho(null); setLiquidar(t); }}><Check size={16} aria-hidden /> Liquidar</button>}
              {!t.liquidado && c.debe > 0 && wa && <a className={ls.botonIcono} href={`https://wa.me/${wa}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" aria-label={`Recordar por WhatsApp a ${t.responsable}`} title="Abrir WhatsApp con el recordatorio escrito"><MessageCircle size={16} aria-hidden /></a>}
            </span>
          </li>;
        })}</ul>}
      </section>;
    })}</div>}
    {edicion && <Formulario recurso={RECURSOS.loteria_asignaciones} fila={edicion === 'nuevo' ? null : edicion} fijos={edicion === 'nuevo' ? { sorteo_id: x.id, entregado: diaMadrid() } : undefined} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
    {liquidar && <DialogoLiquidar t={liquidar} x={x} cerrar={() => setLiquidar(null)} hecho={m => { setLiquidar(null); setHecho(m); router.refresh(); }} />}
  </section>;
}

/** Recoger dinero y papeletas de un talonario: calcula lo que falta y lo cierra si cuadra. */
function DialogoLiquidar({ t, x, cerrar, hecho }: { t: Talonario; x: ResumenSorteo; cerrar: () => void; hecho: (m: string) => void }) {
  const [devueltas, setDevueltas] = useState(String(t.devueltas));
  const [dinero, setDinero] = useState<string | null>(null);
  const [aunque, setAunque] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const dev = Number(devueltas || 0), valida = Number.isInteger(dev) && dev >= 0 && dev <= t.unidades;
  const antes = cuentaTalonario({ ...t, devueltas: valida ? dev : t.devueltas }, x.precio_centimos);
  // Mientras no se escriba otra cosa, se propone todo lo que falta.
  const escrito = dinero ?? (antes.debe / 100).toFixed(2).replace('.', ',');
  const ahora = Math.round(Number(escrito.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100), importeOk = Number.isFinite(ahora) && ahora >= 0;
  const queda = cuentaTalonario({ unidades: t.unidades, devueltas: valida ? dev : t.devueltas, cobrado_centimos: t.cobrado_centimos + (importeOk ? ahora : 0) }, x.precio_centimos);
  const cierra = queda.debe === 0 || aunque;

  const guardar = () => {
    if (!valida) return setError(`Las devueltas tienen que estar entre 0 y ${t.unidades}.`);
    if (!importeOk) return setError('Escribe el importe en euros, por ejemplo 52,50.');
    setError(null);
    iniciar(async () => {
      const res = await guardarRecurso('loteria_asignaciones', { id: t.id, devueltas: dev, cobrado_centimos: t.cobrado_centimos + ahora, liquidado: cierra });
      if (!res.ok) return setError(res.error ?? 'No se pudo guardar.');
      hecho(cierra ? `Liquidado el talonario de ${t.responsable}.` : `Apuntados ${euros(ahora)} de ${t.responsable}. Faltan ${euros(queda.debe)}.`);
    });
  };
  return <Cajon titulo="Liquidar talonario" cerrar={cerrar} enviar={guardar} boton={cierra ? 'Guardar y liquidar' : 'Guardar sin cerrar'} pendiente={pendiente} error={error}>
    <div className={ui.cardFlat}><p className={ui.strong} style={{ margin: 0 }}>{t.responsable}</p>
      <p className={ui.muted} style={{ margin: '4px 0 0' }}>{t.unidades} {unidad(x.formato, t.unidades)} a {euros(x.precio_centimos)} · ya ha entregado {euros(t.cobrado_centimos)}</p></div>
    <label className={ui.field}><span className={ui.label}>Papeletas devueltas sin vender</span>
      <input className={ui.input} type="number" inputMode="numeric" min={0} max={t.unidades} value={devueltas} onChange={e => setDevueltas(e.target.value)} /><span className={ui.help}>En total, contando las que ya devolvió.</span></label>
    <label className={ui.field}><span className={ui.label}>Dinero que entrega ahora (€)</span>
      <input className={ui.input} inputMode="decimal" value={escrito} onChange={e => setDinero(e.target.value)} /><span className={ui.help}>Con {valida ? t.unidades - dev : '—'} vendidas faltaban {euros(antes.debe)}.</span></label>
    <p className={s.resultado} data-ok={queda.debe === 0 || undefined}>{queda.debe ? <>Seguirá debiendo <b>{euros(queda.debe)}</b></> : queda.sobra ? <>Cuadra y sobran <b>{euros(queda.sobra)}</b></> : <b>Cuadra: se cierra el talonario</b>}</p>
    {queda.debe > 0 && <label className={s.casilla}><input type="checkbox" checked={aunque} onChange={e => setAunque(e.target.checked)} /> Cerrarlo aunque falte dinero</label>}
  </Cajon>;
}

/* ------------------------------------------------------------------ Ventas */

const ESTADO: Record<EstadoPedido, { titulo: string; nota: string; corto: string; color: string }> = {
  reservado: { titulo: 'Reservadas sin pagar', nota: 'Cobrar', corto: 'Sin pagar', color: '#b87708' },
  pagado: { titulo: 'Pagadas, por entregar', nota: 'Dar las papeletas', corto: 'Por entregar', color: '#1763c6' },
  entregado: { titulo: 'Entregadas', nota: 'Terminadas', corto: 'Entregadas', color: '#12803b' },
  cancelado: { titulo: 'Canceladas', nota: 'Las papeletas vuelven a estar libres', corto: 'Canceladas', color: '#64748b' },
};
const ESTADOS = Object.keys(ESTADO) as EstadoPedido[];

/** `cargos`: pedido → cargo pendiente de la familia. Null si este perfil no puede ver los cobros. */
export function Ventas({ x, pedidos, contactos, cargos, opciones, puedeEscribir, puedeCobrar }: {
  x: ResumenSorteo; pedidos: Pedido[]; contactos: Contactos; cargos: Record<string, string> | null; opciones: Opciones; puedeEscribir: boolean; puedeCobrar: boolean;
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todas' | EstadoPedido>('todas');
  const [canal, setCanal] = useState('');
  const [cerrados, setCerrados] = useState<Partial<Record<EstadoPedido, boolean>>>({});
  const [edicion, setEdicion] = useState<Pedido | 'nueva' | null>(null);
  const [cobrar, setCobrar] = useState<Pedido | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const hoy = diaMadrid(), q = normal(buscar.trim());
  const base = pedidos.filter(p => (!canal || p.canal === canal) && (!q || normal(`${p.nombre} ${p.telefono ?? ''}`).includes(q)));
  const visibles = base.filter(p => ver === 'todas' || p.estado === ver);
  const sumar = (l: Pedido[]) => l.reduce((a, p) => a + p.importe_centimos, 0), uds = (l: Pedido[]) => l.reduce((a, p) => a + p.unidades, 0);
  const vivos = visibles.filter(p => p.estado !== 'cancelado');

  const entregar = (p: Pedido) => {
    setEnCurso(p.id); setAviso(null);
    iniciar(async () => {
      const res = await guardarRecurso('loteria_pedidos', { id: p.id, estado: 'entregado' });
      setEnCurso(null);
      setAviso(res.ok ? { ok: true, texto: `Entregado a ${p.nombre}: ${n(p.unidades, unidad(x.formato, 1), unidad(x.formato))}.` } : { ok: false, texto: res.error ?? 'No se pudo guardar.' });
      if (res.ok) router.refresh();
    });
  };
  // Las reservas de «Mi club» tienen un cargo de la familia: se cobra el cargo, y eso marca la reserva como pagada.
  const loCobraTesoreria = (p: Pedido) => !puedeCobrar && (cargos ? !!cargos[p.id] : p.canal === 'online');

  return <section className={ui.section} aria-label="Ventas">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Comprador o teléfono…" etiqueta="Buscar ventas" />
      <Segmento etiqueta="Estado" valor={ver} cambiar={setVer} opciones={[{ valor: 'todas', texto: 'Todas', n: base.length },
        ...ESTADOS.map(k => ({ valor: k, texto: ESTADO[k].corto, n: base.filter(p => p.estado === k).length })).filter(o => o.n || ver === o.valor)]} />
      <Desplegable etiqueta="Dónde se vendió" valor={canal} cambiar={setCanal} todos="Club y «Mi club»" opciones={[['club', 'En el club'], ['online', 'En «Mi club»']]} />
      <div className={ls.fin}><span className={ls.resumen}>{n(uds(vivos), unidad(x.formato, 1), unidad(x.formato))} · <b>{euros(sumar(vivos))}</b></span>
        {puedeEscribir && <button type="button" className={ui.btn} onClick={() => setEdicion('nueva')}><Plus size={16} aria-hidden /> Apuntar venta</button>}</div>
    </div>
    {aviso && <p className={`${ui.alert} ${aviso.ok ? ui.success : ui.error}`} role="status">{aviso.texto}</p>}
    {!visibles.length ? <p className={ui.empty}>{pedidos.length ? 'Ninguna venta coincide.' : 'Sin ventas de este sorteo todavía.'}</p> : <div className={ls.grupos}>{ESTADOS.map(k => {
      const l = visibles.filter(p => p.estado === k).sort((a, b) => k === 'reservado' || k === 'pagado' ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
      if (!l.length) return null;
      const g = ESTADO[k], abierto = !(cerrados[k] ?? ((k === 'entregado' || k === 'cancelado') && ver === 'todas' && !q && visibles.length > l.length));
      return <section key={k} className={ls.grupo} style={conColor(g.color)}>
        <button type="button" className={ls.grupoCab} aria-expanded={abierto} onClick={() => setCerrados(v => ({ ...v, [k]: abierto }))}>
          <ChevronRight size={18} className={ls.giro} aria-hidden /><strong>{g.titulo}</strong><small>{g.nota} · {n(l.length, 'venta', 'ventas')}, {n(uds(l), unidad(x.formato, 1), unidad(x.formato))}</small><span className={ls.total}>{euros(sumar(l))}</span>
        </button>
        {abierto && <ul className={ls.filas}>{l.map(p => {
          const telefono = p.telefono ?? contactos.telefonos[p.familia_id ?? ''] ?? null, wa = telefonoWhatsapp(telefono);
          const cuantas = n(p.unidades, unidad(x.formato, 1), unidad(x.formato));
          const texto = k === 'reservado'
            ? `Hola: os escribimos del Retuerto Sport. Tenéis reservadas ${cuantas} de ${x.nombre} (nº ${x.numero}) a nombre de ${p.nombre}. Falta pagar ${euros(p.importe_centimos)}. ¡Gracias!`
            : `Hola: os escribimos del Retuerto Sport. Ya podéis recoger en el club ${cuantas} de ${x.nombre} (nº ${x.numero}) a nombre de ${p.nombre}. ¡Gracias!`;
          return <li key={p.id} className={`${ls.fila} ${s.venta}`}>
            <span className={ls.quien}><Avatar nombre={nombreCorto(p.nombre)} /><span className={ls.texto}><button type="button" onClick={() => setEdicion(p)}>{p.nombre}</button><small>{[telefono, haceDias(diaMadrid(new Date(p.created_at)), hoy)].filter(Boolean).join(' · ')}</small></span></span>
            <span className={ls.pill} style={conColor(p.canal === 'online' ? '#7c3aed' : '#475569')}>{p.canal === 'online' ? '«Mi club»' : 'En el club'}</span>
            <span className={s.papeletas}><b>{p.unidades}</b><small>{unidad(x.formato, p.unidades)}</small></span>
            <span className={ls.importe}>{euros(p.importe_centimos)}</span>
            <span className={ls.acciones}>
              {k === 'reservado' && puedeEscribir && (loCobraTesoreria(p) ? <small className={s.nota}>Lo cobra tesorería</small>
                : <button type="button" className={ui.btnSec} onClick={() => { setAviso(null); setCobrar(p); }}><Check size={16} aria-hidden /> Cobrar</button>)}
              {k === 'pagado' && puedeEscribir && <button type="button" className={ui.btnSec} onClick={() => entregar(p)} disabled={enCurso !== null}><PackageCheck size={16} aria-hidden /> {enCurso === p.id ? 'Guardando…' : 'Entregada'}</button>}
              {(k === 'reservado' || k === 'pagado') && wa && <a className={ls.botonIcono} href={`https://wa.me/${wa}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" aria-label={`Avisar por WhatsApp a ${p.nombre}`} title="Abrir WhatsApp con el aviso escrito"><MessageCircle size={16} aria-hidden /></a>}
            </span>
          </li>;
        })}</ul>}
      </section>;
    })}</div>}
    {edicion && <Formulario recurso={RECURSOS.loteria_pedidos} fila={edicion === 'nueva' ? null : edicion} fijos={edicion === 'nueva' ? { sorteo_id: x.id } : undefined} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
    {cobrar && <DialogoCobrar p={cobrar} x={x} cargo={cargos?.[cobrar.id] ?? null} cerrar={() => setCobrar(null)} hecho={texto => { setCobrar(null); setAviso({ ok: true, texto }); router.refresh(); }} />}
  </section>;
}

function DialogoCobrar({ p, x, cargo, cerrar, hecho }: { p: Pedido; x: ResumenSorteo; cargo: string | null; cerrar: () => void; hecho: (m: string) => void }) {
  const [metodo, setMetodo] = useState<string>('efectivo');
  const [entregada, setEntregada] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const guardar = () => { setError(null); iniciar(async () => {
    if (cargo) {
      const res = await guardarRecurso('cargos', { id: cargo, estado: 'pagado', metodo, pagado_at: new Date().toISOString() });
      if (!res.ok) return setError(res.error ?? 'No se pudo cobrar.');
    }
    if (!cargo || entregada) {
      const res = await guardarRecurso('loteria_pedidos', { id: p.id, estado: entregada ? 'entregado' : 'pagado' });
      if (!res.ok) { if (!cargo) return setError(res.error ?? 'No se pudo guardar.'); return hecho(`Cobrado a ${p.nombre}, pero no se ha podido marcar como entregada. Márcalo desde «Por entregar».`); }
    }
    hecho(`Cobrado a ${p.nombre}: ${euros(p.importe_centimos)}.${cargo ? ' Se ha apuntado en contabilidad.' : ''}`);
  }); };
  return <Cajon titulo="Cobrar reserva" cerrar={cerrar} enviar={guardar} boton="Marcar como cobrada" pendiente={pendiente} error={error}>
    <div className={ui.cardFlat}><p className={ui.strong} style={{ margin: 0 }}>{p.nombre}</p>
      <p className={ui.muted} style={{ margin: '4px 0 0' }}>{n(p.unidades, unidad(x.formato, 1), unidad(x.formato))} de {x.nombre}</p><p className={ui.kpiValue} style={{ margin: '8px 0 0' }}>{euros(p.importe_centimos)}</p></div>
    {cargo ? <fieldset className={ui.field} style={{ border: 0, padding: 0, margin: 0 }}><legend className={ui.label}>Forma de pago</legend>
      <div className={ui.chips} role="radiogroup">{METODOS.map(([v, l]) => <label key={v} className={ui.chip} data-on={metodo === v || undefined}><input type="radio" name="metodo" value={v} checked={metodo === v} onChange={() => setMetodo(v)} className="sr-only" />{l}</label>)}</div>
      <p className={ui.help}>También se cierra el cargo de la familia y se apunta en contabilidad.</p></fieldset>
      : <p className={ui.help}>Esta venta no tiene cargo de familia: el ingreso no se apunta solo en contabilidad.</p>}
    <label className={s.casilla}><input type="checkbox" checked={entregada} onChange={e => setEntregada(e.target.checked)} /> Ya se lleva las papeletas</label>
  </Cajon>;
}

/* ------------------------------------------------------------------ Sorteos */

export type FilaSorteo = { id: string; [k: string]: unknown };

export function Sorteos({ sorteos, filas, actual, opciones, puedeEscribir }: { sorteos: ResumenSorteo[]; filas: FilaSorteo[]; actual: string | null; opciones: Opciones; puedeEscribir: boolean }) {
  const router = useRouter();
  const [edicion, setEdicion] = useState<FilaSorteo | null>(null);
  const [copia, setCopia] = useState<ResumenSorteo | null>(null);
  const hoy = diaMadrid();
  const orden = [...sorteos].sort((a, b) => b.fecha_sorteo.localeCompare(a.fecha_sorteo));
  return <section className={ui.section} aria-label="Sorteos">
    <div className={ls.barra}><p className={ls.resumen} style={{ margin: 0 }}>{n(orden.length, 'sorteo', 'sorteos')}</p></div>
    {!orden.length ? <p className={ui.empty}>Todavía no hay sorteos. Crea el primero con su número y el precio.</p> : <ul className={s.sorteos}>{orden.map(x => {
      const colocadas = x.asignadas + x.vendidas_pedidos, jugado = x.fecha_sorteo < hoy, fila = filas.find(f => f.id === x.id);
      return <li key={x.id} data-actual={x.id === actual || undefined} data-inactivo={!x.activo || undefined}>
        <header><p className={s.mini}>{x.numero}</p><div><h3>{x.nombre}</h3><p>{fechaCorta(x.fecha_sorteo)} · {!x.activo ? 'inactivo' : jugado ? 'jugado' : x.fecha_sorteo === hoy ? 'hoy' : `faltan ${n(diasEntre(hoy, x.fecha_sorteo), 'día', 'días')}`}</p></div></header>
        <div className={s.sorteoBarra}><span className={ls.pista}><i style={{ width: `${Math.min(100, (colocadas / Math.max(1, x.unidades_total)) * 100)}%`, background: '#12803b' }} /></span><small>{colocadas.toLocaleString('es-ES', { useGrouping: 'always' })} de {n(x.unidades_total, unidad(x.formato, 1), unidad(x.formato))} colocadas</small></div>
        <dl><div><dt>Precio</dt><dd>{euros(x.precio_centimos)}</dd></div><div><dt>Juega</dt><dd>{euros(x.juega_centimos)}</dd></div><div><dt>Beneficio previsto</dt><dd className={ls.mas}>{euros(x.beneficio_previsto_centimos)}</dd></div></dl>
        {x.premio_centimos ? <p className={s.premio}><Trophy size={16} aria-hidden />Premio de {euros(x.premio_centimos)} por {unidad(x.formato, 1)}</p> : x.premio_centimos === 0 ? <p className={s.premio} data-no>Sin premio</p> : null}
        <footer>
          {x.id === actual ? <span className={ls.pill} style={conColor('#b4102f')}>Es el que estás viendo</span> : <button type="button" className={ui.btnSec} onClick={() => router.push(`/gestion/loteria?sorteo=${x.id}`)}>Ver este sorteo</button>}
          {puedeEscribir && !jugado && <button type="button" className={ui.btnGhost} onClick={() => setCopia(x)}><Plus size={15} aria-hidden /> Añadir otro número</button>}
          {puedeEscribir && fila && <button type="button" className={ui.btnGhost} onClick={() => setEdicion(fila)}>{jugado && x.premio_centimos == null ? <><Trophy size={15} aria-hidden /> Apuntar premio</> : <><Pencil size={15} aria-hidden /> Editar</>}</button>}
        </footer>
      </li>;
    })}</ul>}
    {edicion && <Formulario recurso={RECURSOS.loteria_sorteos} fila={edicion} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
    {copia && <Formulario recurso={RECURSOS.loteria_sorteos} fila={null} fijos={otroNumero(copia)} titulo="Añadir otro número" opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setCopia(null)} guardado={() => { setCopia(null); router.refresh(); }} />}
  </section>;
}
