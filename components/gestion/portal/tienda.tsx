'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ShoppingBag, Trash2, TriangleAlert, Shirt, ChevronRight } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { PagarAhora } from './pagos';
import styles from './portal.module.css';
import { Progreso, ResultadoGestion } from './flujo';

export interface Producto {
  id: string; nombre: string; descripcion: string | null; precio_centimos: number;
  tallas: string[]; personalizable: boolean; agotado: boolean;
}
interface Linea { clave: string; producto: Producto; talla: string; cantidad: number; personalizacion: string }

function TarjetaProducto({ p, alAnadir }: { p: Producto; alAnadir: (l: Omit<Linea, 'clave' | 'producto'>) => void }) {
  const [talla, setTalla] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [personalizacion, setPersonalizacion] = useState('');
  const [falta, setFalta] = useState(false);
  const id = `p-${p.id.slice(0, 8)}`;
  return <article className={styles.producto}>
    <div className={styles.productoCabecera}><span className={styles.productoIcono}><Shirt size={27} aria-hidden /></span><div>
      <h3>{p.nombre}</h3>
      {p.descripcion && <p className={ui.muted} style={{ fontSize: 14 }}>{p.descripcion}</p>}
    </div><span className={styles.precio}>{euros(p.precio_centimos)}</span></div>
    {p.agotado ? <span className={`${ui.badge} ${ui.neutro}`}>Agotado</span> : <>
      {p.tallas.length > 0 && <div className={ui.field}>
        <span className={ui.label} id={`${id}-talla`}>Elige talla</span>
        <div className={styles.tallas} role="group" aria-labelledby={`${id}-talla`}>{p.tallas.map(t => <button key={t} type="button" aria-pressed={talla === t} onClick={() => { setTalla(t); setFalta(false); }}>{t}</button>)}</div>
        {falta && <span className={ui.help} role="alert">Elige una talla.</span>}
      </div>}
      {p.personalizable && <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-pers`}>Nombre y dorsal (opcional)</label>
        <input id={`${id}-pers`} className={ui.input} maxLength={40} value={personalizacion} onChange={e => setPersonalizacion(e.target.value)} placeholder="Ej.: MARTA 7" />
      </div>}
      <div className={styles.filaEntre}>
        <div className={styles.stepper} role="group" aria-label={`Cantidad de ${p.nombre}`}>
          <button type="button" onClick={() => setCantidad(c => Math.max(1, c - 1))} disabled={cantidad <= 1} aria-label="Una menos">−</button>
          <output>{cantidad}</output>
          <button type="button" onClick={() => setCantidad(c => Math.min(20, c + 1))} disabled={cantidad >= 20} aria-label="Una más">+</button>
        </div>
        <button className={ui.btn} onClick={() => {
          if (p.tallas.length && !talla) return setFalta(true);
          alAnadir({ talla, cantidad, personalizacion: personalizacion.trim() });
          setCantidad(1); setPersonalizacion('');
        }}>Añadir al pedido</button>
      </div>
    </>}
  </article>;
}

export function Tienda({ productos, jugadores, demo = false }: { productos: Producto[]; jugadores: { id: string; nombre: string }[]; demo?: boolean }) {
  const router = useRouter();
  const [carrito, setCarrito] = useState<Linea[]>([]);
  const [jugador, setJugador] = useState(jugadores.length === 1 ? jugadores[0].id : '');
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState<{ cargo_id: string; total_centimos: number; unidades: number; destinatario: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const [vista, setVista] = useState<'catalogo' | 'pedido'>('catalogo');
  const unidades = carrito.reduce((s, l) => s + l.cantidad, 0);
  const total = carrito.reduce((s, l) => s + l.cantidad * l.producto.precio_centimos, 0);

  const anadir = (producto: Producto) => (l: Omit<Linea, 'clave' | 'producto'>) => {
    setHecho(null);
    setCarrito(prev => {
      const clave = `${producto.id}|${l.talla}|${l.personalizacion}`;
      const existe = prev.find(x => x.clave === clave);
      if (existe) return prev.map(x => x.clave === clave ? { ...x, cantidad: Math.min(20, x.cantidad + l.cantidad) } : x);
      return [...prev, { ...l, clave, producto }];
    });
  };
  const pedir = () => empezar(async () => {
    const destinatario = jugadores.find(j => j.id === jugador)?.nombre ?? 'Familia';
    if (demo) { setHecho({ cargo_id: 'demo', total_centimos: total, unidades, destinatario }); setCarrito([]); setError(''); return; }
    const r = await accion<{ cargo_id: string; total_centimos: number }>('retuerto_portal_pedir_tienda', {
      p_jugador_id: jugador || null,
      p_lineas: carrito.map(l => ({ producto_id: l.producto.id, talla: l.talla || null, cantidad: l.cantidad, personalizacion: l.personalizacion || null })),
    });
    if (!r.ok) return setError(r.error ?? 'No se ha podido hacer el pedido.');
    setError(''); setCarrito([]); setHecho(r.data ? { ...r.data, unidades, destinatario } : null);
    router.refresh();
  });

  return <>
    <div className={styles.pestanas} role="group" aria-label="Tienda">
      <button type="button" aria-pressed={vista === 'catalogo'} disabled={pendiente} onClick={() => setVista('catalogo')}><Shirt size={18} aria-hidden />Catálogo</button>
      <button type="button" aria-pressed={vista === 'pedido'} disabled={pendiente} onClick={() => setVista('pedido')}><ShoppingBag size={18} aria-hidden />Mi pedido{unidades > 0 && <span className={styles.contador}>{unidades}</span>}</button>
    </div>
    <Progreso pasos={['Elegir productos', 'Revisar pedido', 'Pedido enviado']} actual={vista === 'catalogo' ? 0 : 1} terminado={!!hecho && vista === 'pedido'} />
    <div className={styles.catalogo} hidden={vista !== 'catalogo'}>
    {productos.length
      ? <div className={styles.tarjetas}>{productos.map(p => <TarjetaProducto key={p.id} p={p} alAnadir={anadir(p)} />)}</div>
      : <p className={ui.empty}>La tienda no tiene productos ahora mismo.</p>}
    {carrito.length > 0 && <button className={styles.revisarPedido} type="button" disabled={pendiente} onClick={() => setVista('pedido')}><ShoppingBag size={21} aria-hidden /><span><strong>{unidades} {unidades === 1 ? 'artículo' : 'artículos'} · {euros(total)}</strong><small>Revisar mi pedido</small></span><ChevronRight size={22} aria-hidden /></button>}
    </div>
    <div className={styles.pedidoPanel} hidden={vista !== 'pedido'}>
    {hecho && <ResultadoGestion titulo={demo ? '¡Pedido simulado!' : '¡Pedido enviado!'} detalle={demo ? 'No se ha enviado ningún pedido al club.' : 'Te avisaremos cuando esté listo para recoger.'} datos={[{ etiqueta: 'Para', valor: hecho.destinatario }, { etiqueta: 'Artículos', valor: hecho.unidades }, { etiqueta: 'Importe', valor: euros(hecho.total_centimos) }]}>
      {!demo && <PagarAhora cargoId={hecho.cargo_id} />}
      <Link className={ui.btnSec} href={demo ? "/mi-club-demo/pagos" : "/mi-club/pagos"}>{demo ? 'Ver pagos de ejemplo' : 'Ver pagos pendientes'}</Link>
      <button className={ui.btnGhost} onClick={() => { setHecho(null); setVista('catalogo'); }}>Volver al catálogo</button>
    </ResultadoGestion>}

    {!carrito.length && !hecho && <div className={styles.vacioPedido}><ShoppingBag size={32} aria-hidden /><strong>Tu pedido está vacío</strong><button className={ui.btn} onClick={() => setVista('catalogo')}>Ver catálogo</button></div>}
    {carrito.length > 0 && <section className={styles.carrito} aria-labelledby="carrito">
      <h2 className={ui.sectionTitle} id="carrito"><ShoppingBag size={18} aria-hidden /> Revisa tu pedido</h2>
      {carrito.map(l => <div key={l.clave} className={styles.lineaCarrito}>
        <span><strong>{l.cantidad} × {l.producto.nombre}</strong>{(l.talla || l.personalizacion) && <span className={ui.muted}> · {[l.talla && `talla ${l.talla}`, l.personalizacion].filter(Boolean).join(' · ')}</span>}</span>
        <span className={styles.importe}>{euros(l.cantidad * l.producto.precio_centimos)}</span>
        <button className={ui.btnGhost} aria-label={`Quitar ${l.producto.nombre}`} disabled={pendiente} onClick={() => setCarrito(c => c.filter(x => x.clave !== l.clave))}><Trash2 size={16} aria-hidden /></button>
      </div>)}
      {jugadores.length > 0 && <div className={ui.field}>
        <label className={ui.label} htmlFor="t-jugador">Para</label>
        <select id="t-jugador" className={ui.select} value={jugador} disabled={pendiente} onChange={e => setJugador(e.target.value)}>
          <option value="">Para la familia</option>
          {jugadores.map(j => <option key={j.id} value={j.id}>{j.nombre}</option>)}
        </select>
      </div>}
      <div className={styles.cierrePedido}>
        <span>Total <strong className={styles.precio}>{euros(total)}</strong></span>
        <button className={ui.btn} onClick={pedir} disabled={pendiente}>{pendiente ? 'Enviando…' : demo ? 'Simular pedido' : 'Confirmar pedido'}</button>
      </div>
      {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    </section>}
    </div>
  </>;
}
