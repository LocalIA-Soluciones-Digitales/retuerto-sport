'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleCheck, ShoppingBag, Trash2, TriangleAlert } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { PagarAhora } from './pagos';
import styles from './portal.module.css';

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
    <div>
      <h3>{p.nombre}</h3>
      {p.descripcion && <p className={ui.muted} style={{ fontSize: 14 }}>{p.descripcion}</p>}
    </div>
    <span className={styles.precio}>{euros(p.precio_centimos)}</span>
    {p.agotado ? <span className={`${ui.badge} ${ui.neutro}`}>Agotado</span> : <>
      {p.tallas.length > 0 && <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-talla`}>Talla</label>
        <select id={`${id}-talla`} className={ui.select} value={talla} aria-invalid={falta || undefined}
          onChange={e => { setTalla(e.target.value); setFalta(false); }}>
          <option value="">Elige talla</option>
          {p.tallas.map(t => <option key={t}>{t}</option>)}
        </select>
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
        <button className={ui.btnSec} onClick={() => {
          if (p.tallas.length && !talla) return setFalta(true);
          alAnadir({ talla, cantidad, personalizacion: personalizacion.trim() });
          setCantidad(1); setPersonalizacion('');
        }}>Añadir</button>
      </div>
    </>}
  </article>;
}

export function Tienda({ productos, jugadores, demo = false }: { productos: Producto[]; jugadores: { id: string; nombre: string }[]; demo?: boolean }) {
  const router = useRouter();
  const [carrito, setCarrito] = useState<Linea[]>([]);
  const [jugador, setJugador] = useState(jugadores.length === 1 ? jugadores[0].id : '');
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState<{ cargo_id: string; total_centimos: number } | null>(null);
  const [pendiente, empezar] = useTransition();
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
    if (demo) { setHecho({ cargo_id: 'demo', total_centimos: total }); setCarrito([]); setError(''); return; }
    const r = await accion<{ cargo_id: string; total_centimos: number }>('retuerto_portal_pedir_tienda', {
      p_jugador_id: jugador || null,
      p_lineas: carrito.map(l => ({ producto_id: l.producto.id, talla: l.talla || null, cantidad: l.cantidad, personalizacion: l.personalizacion || null })),
    });
    if (!r.ok) return setError(r.error ?? 'No se ha podido hacer el pedido.');
    setError(''); setCarrito([]); setHecho(r.data ?? null);
    router.refresh();
  });

  return <>
    {productos.length
      ? <div className={styles.tarjetas}>{productos.map(p => <TarjetaProducto key={p.id} p={p} alAnadir={anadir(p)} />)}</div>
      : <p className={ui.empty}>La tienda no tiene productos ahora mismo.</p>}

    {hecho && <div className={ui.section}>
      <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />Pedido hecho por {euros(hecho.total_centimos)}. {demo ? 'Pedido simulado, no se ha enviado al club.' : 'Te avisaremos cuando esté listo para recoger.'}</p>
      <div className={ui.actions}>
        {!demo && <PagarAhora cargoId={hecho.cargo_id} />}
        <Link className={ui.btnSec} href={demo ? "/mi-club-demo/pagos" : "/mi-club/pagos"}>{demo ? 'Ver pagos de ejemplo' : 'Pagar en el club'}</Link>
      </div>
    </div>}

    {carrito.length > 0 && <section className={styles.carrito} aria-labelledby="carrito">
      <h2 className={ui.sectionTitle} id="carrito"><ShoppingBag size={18} aria-hidden /> Tu pedido</h2>
      {carrito.map(l => <div key={l.clave} className={styles.lineaCarrito}>
        <span><strong>{l.cantidad} × {l.producto.nombre}</strong>{(l.talla || l.personalizacion) && <span className={ui.muted}> · {[l.talla && `talla ${l.talla}`, l.personalizacion].filter(Boolean).join(' · ')}</span>}</span>
        <span className={styles.importe}>{euros(l.cantidad * l.producto.precio_centimos)}</span>
        <button className={ui.btnGhost} aria-label={`Quitar ${l.producto.nombre}`} onClick={() => setCarrito(c => c.filter(x => x.clave !== l.clave))}><Trash2 size={16} aria-hidden /></button>
      </div>)}
      {jugadores.length > 0 && <div className={ui.field}>
        <label className={ui.label} htmlFor="t-jugador">Para</label>
        <select id="t-jugador" className={ui.select} value={jugador} onChange={e => setJugador(e.target.value)}>
          <option value="">Para la familia</option>
          {jugadores.map(j => <option key={j.id} value={j.id}>{j.nombre}</option>)}
        </select>
      </div>}
      <div className={styles.filaEntre}>
        <span>Total <strong className={styles.precio}>{euros(total)}</strong></span>
        <button className={ui.btn} onClick={pedir} disabled={pendiente}>{pendiente ? 'Enviando…' : 'Hacer pedido'}</button>
      </div>
      {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
    </section>}
  </>;
}
