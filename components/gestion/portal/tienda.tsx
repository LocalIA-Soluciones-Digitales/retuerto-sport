'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Check, ChevronRight, Plus, Shirt, ShoppingBag, Trash2, TriangleAlert, X } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros } from '@/lib/gestion/formato';
import { categoriasCon, categoriaTienda } from '@/lib/gestion/tienda';
import { conColor } from '../color';
import { IconoProducto } from '../icono-producto';
import ui from '../ui.module.css';
import { PagarAhora } from './pagos';
import styles from './portal.module.css';
import { Progreso, ResultadoGestion } from './flujo';

export interface Producto {
  id: string; nombre: string; categoria?: string; descripcion: string | null; precio_centimos: number;
  tallas: string[]; personalizable: boolean; agotado: boolean;
}
interface Linea { clave: string; producto: Producto; talla: string; cantidad: number; personalizacion: string }

const CANTIDADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function TarjetaProducto({ p, alAnadir }: { p: Producto; alAnadir: (l: Omit<Linea, 'clave' | 'producto'>) => void }) {
  const [talla, setTalla] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [conNombre, setConNombre] = useState(false);
  const [personalizacion, setPersonalizacion] = useState('');
  const [falta, setFalta] = useState(false);
  const [anadido, setAnadido] = useState(0);
  useEffect(() => {
    if (!anadido) return;
    const t = setTimeout(() => setAnadido(0), 2000);
    return () => clearTimeout(t);
  }, [anadido]);
  const id = `p-${p.id.slice(0, 8)}`;
  return <article className={styles.producto} data-agotado={p.agotado || undefined}>
    <div className={styles.productoCabecera}>
      <span className={styles.productoIcono} style={conColor(categoriaTienda(p.categoria).color)}><IconoProducto nombre={p.nombre} categoria={p.categoria} tam={32} /></span>
      <h3>{p.nombre}</h3>
      <span className={styles.precio}>{euros(p.precio_centimos)}</span>
    </div>
    <p className={styles.productoTexto}>{p.descripcion}</p>
    {p.agotado ? <p className={styles.agotado}>Agotado</p> : <div className={styles.compra}>
      {p.personalizable && (conNombre ? <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-pers`}>Nombre y dorsal</label>
        <div className={styles.personalizar}>
          <input id={`${id}-pers`} className={ui.input} maxLength={40} value={personalizacion} autoFocus onChange={e => setPersonalizacion(e.target.value)} placeholder="Ej.: MARTA 7" />
          <button type="button" aria-label="Sin nombre ni dorsal" onClick={() => { setConNombre(false); setPersonalizacion(''); }}><X size={17} aria-hidden /></button>
        </div>
      </div> : <button type="button" className={styles.anadirNombre} onClick={() => setConNombre(true)}><Plus size={15} aria-hidden />Añadir nombre y dorsal</button>)}
      <div className={styles.opcionesCompra} data-sin-talla={!p.tallas.length || undefined}>
        {p.tallas.length > 0 && <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-talla`}>Talla</label>
          <select id={`${id}-talla`} className={ui.select} value={talla} aria-invalid={falta || undefined} aria-describedby={falta ? `${id}-falta` : undefined} onChange={e => { setTalla(e.target.value); setFalta(false); }}>
            <option value="">Elige talla</option>{p.tallas.map(t => <option key={t}>{t}</option>)}
          </select>
        </div>}
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-cant`}>Cantidad</label>
          <select id={`${id}-cant`} className={ui.select} value={cantidad} onChange={e => setCantidad(Number(e.target.value))}>{CANTIDADES.map(n => <option key={n}>{n}</option>)}</select>
        </div>
      </div>
      {falta && <span className={styles.faltaTalla} id={`${id}-falta`} role="alert">Elige una talla para añadirlo.</span>}
      <button type="button" className={`${ui.btn} ${styles.anadir}`} data-hecho={anadido > 0 || undefined} onClick={() => {
        if (p.tallas.length && !talla) return setFalta(true);
        alAnadir({ talla, cantidad, personalizacion: personalizacion.trim() });
        setCantidad(1); setPersonalizacion(''); setConNombre(false); setAnadido(Date.now());
      }}>{anadido ? <><Check size={17} aria-hidden />Añadido</> : 'Añadir al pedido'}</button>
    </div>}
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
  const [cat, setCat] = useState('');
  const categorias = categoriasCon(productos), visibles = productos.filter(p => !cat || categoriaTienda(p.categoria).valor === cat);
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
    {categorias.length > 1 && <select className={`${ui.select} ${styles.filtroTienda}`} aria-label="Categoría" value={cat} onChange={e => setCat(e.target.value)}>
      <option value="">Todas las categorías</option>{categorias.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>}
    {visibles.length
      ? <div className={styles.productos}>{visibles.map(p => <TarjetaProducto key={p.id} p={p} alAnadir={anadir(p)} />)}</div>
      : <p className={ui.empty}>La tienda no tiene productos ahora mismo.</p>}
    {carrito.length > 0 && <button className={styles.revisarPedido} data-barra-fija type="button" disabled={pendiente} onClick={() => setVista('pedido')}><ShoppingBag size={21} aria-hidden /><span><strong>{unidades} {unidades === 1 ? 'artículo' : 'artículos'} · {euros(total)}</strong><small>Revisar mi pedido</small></span><ChevronRight size={22} aria-hidden /></button>}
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
