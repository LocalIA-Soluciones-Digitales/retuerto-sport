'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IconoProducto } from '../icono-producto';
import { ArrowRight, Check, ChevronRight, MessageCircle, PackageCheck, Pencil, Plus } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros } from '@/lib/gestion/formato';
import { categoriasCon, categoriaTienda } from '@/lib/gestion/tienda';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import k from '../kit.module.css';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Avatar } from '../recurso';
import { plural, porPreparar, siguientePaso, type EstadoTienda, type LineaTienda, type PedidoTienda } from '../resumenes';
import ui from '../ui.module.css';
import { telefonoWhatsapp } from './apuntes';
import { haceDias } from './loteria';
import s from './tienda.module.css';

const ESTADO: Record<EstadoTienda, { titulo: string; nota: string; corto: string; color: string }> = {
  pagado: { titulo: 'Pagados, por preparar', nota: 'Buscar las prendas', corto: 'Por preparar', color: '#1763c6' },
  preparado: { titulo: 'Listos para recoger', nota: 'Avisar y entregar', corto: 'Listos', color: '#7c3aed' },
  pendiente_pago: { titulo: 'Esperan el pago', nota: 'No se preparan hasta cobrarlos', corto: 'Sin pagar', color: '#b87708' },
  entregado: { titulo: 'Entregados', nota: 'Terminados', corto: 'Entregados', color: '#157a43' },
  cancelado: { titulo: 'Cancelados', nota: 'Anulados', corto: 'Cancelados', color: '#64748b' },
};
const ESTADOS = Object.keys(ESTADO) as EstadoTienda[];
const prendas = (l: LineaTienda[]) => l.reduce((a, x) => a + x.cantidad, 0);

export function Pedidos({ pedidos, lineas, telefonos, opciones, puedeEscribir, verCobros }: {
  pedidos: PedidoTienda[]; lineas: LineaTienda[]; telefonos: Record<string, string | null>; opciones: Opciones; puedeEscribir: boolean; verCobros: boolean;
}) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todos' | EstadoTienda>('todos');
  const [cerrados, setCerrados] = useState<Partial<Record<EstadoTienda, boolean>>>({});
  const editor = useEditor(opciones), g = useGuardar();
  const hoy = diaMadrid(), q = normal(buscar.trim());
  const familia = Object.fromEntries((opciones.familias ?? []).map(o => [o.id, o.label]));
  const jugador = Object.fromEntries((opciones.jugadores ?? []).map(o => [o.id, o]));
  const de = (p: PedidoTienda) => lineas.filter(l => l.pedido_id === p.id);
  const base = pedidos.filter(p => !q || normal(`${familia[p.familia_id] ?? ''} ${jugador[p.jugador_id ?? '']?.label ?? ''} ${de(p).map(l => `${l.nombre} ${l.personalizacion ?? ''}`).join(' ')}`).includes(q));
  const visibles = base.filter(p => ver === 'todos' || p.estado === ver);

  return <section className={ui.section} aria-label="Pedidos">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Familia, jugador o producto…" etiqueta="Buscar pedidos" />
      <Segmento etiqueta="Estado" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Todos', n: base.length },
        ...ESTADOS.map(e => ({ valor: e, texto: ESTADO[e].corto, n: base.filter(p => p.estado === e).length })).filter(o => o.n || ver === o.valor)]} />
    </div>
    {g.aviso}
    {!visibles.length ? <p className={ui.empty}>{pedidos.length ? 'Ningún pedido coincide.' : 'Todavía no hay pedidos. Las familias los hacen desde «Mi club».'}</p> : <div className={ls.grupos}>{ESTADOS.map(e => {
      const l = visibles.filter(p => p.estado === e).sort((a, b) => e === 'entregado' || e === 'cancelado' ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at));
      if (!l.length) return null;
      const abierto = !(cerrados[e] ?? ((e === 'entregado' || e === 'cancelado') && ver === 'todos' && !q && visibles.length > l.length));
      return <section key={e} className={ls.grupo} style={conColor(ESTADO[e].color)}>
        <button type="button" className={ls.grupoCab} aria-expanded={abierto} onClick={() => setCerrados(v => ({ ...v, [e]: abierto }))}>
          <ChevronRight size={18} className={ls.giro} aria-hidden /><strong>{ESTADO[e].titulo}</strong><small>{ESTADO[e].nota} · {plural(l.length, 'pedido', 'pedidos')}</small>
          <span className={ls.total}>{euros(l.reduce((a, p) => a + p.total_centimos, 0))}</span>
        </button>
        {abierto && <ul className={ls.filas}>{l.map(p => {
          const suyas = de(p), nombre = familia[p.familia_id] ?? 'Familia', j = jugador[p.jugador_id ?? ''], paso = siguientePaso(p.estado);
          const wa = telefonoWhatsapp(telefonos[p.familia_id] ?? null), lista = suyas.map(x => `${x.cantidad} × ${x.nombre}${x.talla ? ` (${x.talla})` : ''}`).join(', ');
          const texto = e === 'preparado' ? `Hola: vuestro pedido de la tienda del Retuerto Sport ya está listo para recoger (${lista}). ¡Gracias!`
            : e === 'pendiente_pago' ? `Hola: tenemos vuestro pedido de la tienda del Retuerto Sport (${lista}). Lo preparamos en cuanto esté pagado: ${euros(p.total_centimos)}. Podéis hacerlo desde «Mi club».` : '';
          return <li key={p.id} className={`${ls.fila} ${s.pedido}`}>
            <span className={ls.quien}><Avatar nombre={nombre.replace(/^Familia /, '')} /><span className={ls.texto}>
              <button type="button" onClick={() => editor.abrir('tienda_pedidos', p as Fila, { escribir: puedeEscribir })}>{nombre}</button>
              <small>{[j && `${j.label}${j.grupo ? ` (${j.grupo})` : ''}`, `pedido ${haceDias(p.created_at.slice(0, 10), hoy)}`].filter(Boolean).join(' · ')}</small></span></span>
            <ul className={s.lineas}>{suyas.map(x => <li key={x.id}><b>{x.cantidad}</b><span>{x.nombre}{x.personalizacion && <em>{x.personalizacion}</em>}</span>{x.talla && <i>{x.talla}</i>}</li>)}
              {!suyas.length && <li><span>Sin detalle</span></li>}{p.notas && <li className={s.notas}>{p.notas}</li>}</ul>
            <span className={ls.importe}>{euros(p.total_centimos)}<small>{plural(prendas(suyas), 'artículo', 'artículos')}</small></span>
            <span className={ls.acciones}>
              {paso && puedeEscribir && <button type="button" className={e === 'pagado' ? ui.btn : ui.btnSec} disabled={g.enCurso === p.id}
                onClick={() => g.guardar('tienda_pedidos', { id: p.id, estado: paso }, paso === 'preparado' ? `Pedido de ${nombre} preparado. Ya puedes avisarles.` : `Pedido entregado a ${nombre}.`)}>
                {paso === 'preparado' ? <><PackageCheck size={16} aria-hidden />Preparado</> : <><Check size={16} aria-hidden />Entregado</>}</button>}
              {e === 'pendiente_pago' && verCobros && <Link className={ui.btnSec} href="/gestion/cobros?tab=pendientes">Cobrar<ArrowRight size={15} aria-hidden /></Link>}
              {texto && wa && <a className={ls.botonIcono} href={`https://wa.me/${wa}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" aria-label={`Avisar por WhatsApp a ${nombre}`} title="Abrir WhatsApp con el mensaje escrito"><MessageCircle size={16} aria-hidden /></a>}
            </span>
          </li>;
        })}</ul>}
      </section>;
    })}</div>}
    {editor.dialogo}
  </section>;
}

/** Lista para ir al almacén: todo lo pagado, sumado por producto y talla. */
export function Preparar({ pedidos, lineas }: { pedidos: PedidoTienda[]; lineas: LineaTienda[] }) {
  const lista = porPreparar(pedidos, lineas), n = pedidos.filter(p => p.estado === 'pagado').length;
  if (!lista.length) return <div className={k.vacio}><PackageCheck size={34} aria-hidden /><strong>Todo preparado</strong><p>No hay pedidos pagados esperando. Cuando entre uno, aquí verás qué prendas y tallas sacar.</p></div>;
  return <section className={ui.section} aria-label="Qué preparar">
    <p className={ls.resumen}>Lo que hay que sacar para <b>{plural(n, 'pedido pagado', 'pedidos pagados')}</b>, sumado por talla.</p>
    <ul className={k.rejilla}>{lista.map(p => <li key={p.producto} className={k.tarjeta} style={conColor('#1763c6')}>
      <p className={k.datos}><strong>{p.producto}</strong><b>{p.total}</b></p>
      <ul className={s.tallas}>{p.tallas.map(t => <li key={t.talla}><span><i>{t.talla}</i><b>× {t.cantidad}</b></span>{t.nombres.length > 0 && <small>{t.nombres.join(' · ')}</small>}</li>)}</ul>
    </li>)}</ul>
  </section>;
}

export function Productos({ productos, pedidos, lineas, puedeEscribir }: { productos: Fila[]; pedidos: PedidoTienda[]; lineas: LineaTienda[]; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState('');
  const [cat, setCat] = useState('');
  const editor = useEditor({}), g = useGuardar(), q = normal(buscar.trim());
  const vivos = new Set(pedidos.filter(p => p.estado !== 'cancelado' && p.estado !== 'pendiente_pago').map(p => p.id));
  const vendidas = (id: unknown) => lineas.filter(l => l.producto_id === id && vivos.has(l.pedido_id)).reduce((a, l) => a + l.cantidad, 0);
  const visibles = productos.filter(p => (!q || normal(String(p.nombre)).includes(q)) && (!cat || categoriaTienda(p.categoria).valor === cat) && (!ver || (ver === 'venta' ? p.activo : ver === 'retirados' ? !p.activo : p.stock !== null && Number(p.stock) <= 5)));
  return <section className={ui.section} aria-label="Productos">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Buscar producto…" etiqueta="Buscar productos" />
      <Desplegable etiqueta="Categoría" valor={cat} cambiar={setCat} todos="Todas las categorías" opciones={categoriasCon(productos)} />
      <Desplegable etiqueta="Cuáles" valor={ver} cambiar={setVer} todos="Todos los productos" opciones={[['venta', 'A la venta'], ['retirados', 'Retirados'], ['poco', 'Quedan 5 o menos']]} />
      <div className={ls.fin}><span className={ls.resumen}><b>{productos.filter(p => p.activo).length}</b> a la venta</span></div>
    </div>
    {g.aviso}
    {!visibles.length ? <p className={ui.empty}>{productos.length ? 'Ningún producto coincide.' : 'Todavía no hay productos.'}</p> : <ul className={k.rejilla}>{visibles.map(p => {
      const tallas = (p.tallas as string[] | null) ?? [], stock = p.stock === null || p.stock === undefined ? null : Number(p.stock), id = String(p.id), c = categoriaTienda(p.categoria);
      return <li key={id} className={k.tarjeta} style={conColor(p.activo ? c.color : '#94a3b8')} data-apagada={!p.activo || undefined}>
        <span className={k.foto}><IconoProducto nombre={String(p.nombre)} categoria={p.categoria} /></span>
        <div className={k.datos}><h3><button type="button" onClick={() => editor.abrir('tienda_productos', p, { escribir: puedeEscribir })}>{String(p.nombre)}</button></h3><b>{euros(p.precio_centimos as number)}</b></div>
        <span className={k.etiqueta}>{c.nombre}</span>
        {p.descripcion ? <p className={k.parrafo}>{String(p.descripcion)}</p> : null}
        <span className={k.tallas}>{tallas.length ? tallas.map(t => <i key={t}>{t}</i>) : <i>Talla única</i>}</span>
        <p className={s.estado}>
          <span className={ls.pill} style={conColor(stock === null ? '#64748b' : stock === 0 ? '#c62828' : stock <= 5 ? '#b87708' : '#157a43')}>{stock === null ? 'Bajo pedido' : stock === 0 ? 'Agotado' : `Quedan ${stock}`}</span>
          {p.personalizable ? <span className={ls.pill} style={conColor('#1763c6')}>Con nombre o dorsal</span> : null}
          <small className={k.nota}>{plural(vendidas(p.id), 'vendido', 'vendidos')}</small>
        </p>
        {puedeEscribir && <div className={k.tarjetaPie}>
          <button type="button" className={ui.btnSec} disabled={g.enCurso === id} onClick={() => g.guardar('tienda_productos', { id, activo: !p.activo }, p.activo ? `${p.nombre} ya no sale en la tienda.` : `${p.nombre} vuelve a estar a la venta.`)}>{p.activo ? 'Retirar de la venta' : 'Poner a la venta'}</button>
          <span className={k.fin}><button type="button" className={ls.botonIcono} onClick={() => editor.abrir('tienda_productos', p)} aria-label={`Editar ${p.nombre}`}><Pencil size={16} aria-hidden /></button></span>
        </div>}
      </li>;
    })}
      {puedeEscribir && !q && !ver && !cat && <li><button type="button" className={s.nuevo} onClick={() => editor.abrir('tienda_productos', null)}><Plus size={26} aria-hidden />Añadir producto</button></li>}
    </ul>}
    {editor.dialogo}
  </section>;
}

