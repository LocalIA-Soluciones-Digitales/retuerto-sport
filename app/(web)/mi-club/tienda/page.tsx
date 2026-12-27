import type { Metadata } from 'next';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { portalInicio } from '@/components/gestion/portal/datos';
import styles from '@/components/gestion/portal/portal.module.css';
import { Tienda, type Producto } from '@/components/gestion/portal/tienda';
import ui from '@/components/gestion/ui.module.css';
import { euros, fecha } from '@/lib/gestion/formato';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Tienda' };

interface PortalTienda {
  productos: Producto[];
  pedidos: { id: string; estado: keyof typeof ESTADO; total_centimos: number; created_at: string; jugador: string | null;
    lineas: { nombre: string; talla: string | null; cantidad: number; personalizacion: string | null }[] }[];
}

const ESTADO = {
  pendiente_pago: ['Sin pagar', ui.aviso], pagado: ['Pagado', ui.ok], preparado: ['Listo para recoger', ui.info],
  entregado: ['Entregado', ui.neutro], cancelado: ['Cancelado', ui.neutro],
} as const;

export default async function TiendaPortal() {
  await exigirFamilia('/mi-club/tienda');
  const [{ data }, inicio] = await Promise.all([rpc<PortalTienda>('retuerto_portal_tienda'), portalInicio()]);
  if (!data) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar la tienda. Inténtalo de nuevo.</p>;
  return <>
    <div>
      <h1 className={styles.titulo}>Tienda del club</h1>
      <p className={styles.intro}>Equipación y ropa del club. Haz el pedido aquí y recógelo en el club cuando te avisemos.</p>
    </div>
    <Tienda productos={data.productos} jugadores={(inicio?.jugadores ?? []).map(j => ({ id: j.id, nombre: j.nombre }))} />

    <section className={ui.section} aria-labelledby="mis-pedidos">
      <h2 className={ui.sectionTitle} id="mis-pedidos">Mis pedidos</h2>
      {data.pedidos.length ? <ul className={ui.list}>{data.pedidos.map(p => <li key={p.id} className={ui.listItem} style={{ flexWrap: 'wrap' }}>
        <div>
          <p className={ui.listTitle}>{p.lineas.map(l => `${l.cantidad} × ${l.nombre}${l.talla ? ` (${l.talla})` : ''}`).join(', ')}</p>
          <p className={ui.listMeta}>{fecha(p.created_at)} · {euros(p.total_centimos)}{p.jugador && ` · para ${p.jugador}`}</p>
        </div>
        <span className={ui.actions}>
          <span className={`${ui.badge} ${ESTADO[p.estado][1]}`}>{ESTADO[p.estado][0]}</span>
          {p.estado === 'pendiente_pago' && <Link className={`${ui.btnSec} ${ui.small}`} href="/mi-club/pagos">Pagar</Link>}
        </span>
      </li>)}</ul> : <p className={ui.empty}>Todavía no has hecho pedidos.</p>}
    </section>
  </>;
}
