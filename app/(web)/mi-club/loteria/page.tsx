import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { CompraLoteria, type Sorteo } from '@/components/gestion/portal/loteria';
import { PagarAhora } from '@/components/gestion/portal/pagos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { euros, fecha } from '@/lib/gestion/formato';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lotería' };

interface PortalLoteria {
  sorteos: Sorteo[];
  pedidos: { id: string; sorteo: string; numero: string; fecha_sorteo: string; unidades: number; importe_centimos: number;
    estado: 'reservado' | 'pagado' | 'entregado' | 'cancelado'; created_at: string; premio_centimos: number | null; cargo_id: string | null }[];
}

const ESTADO = { reservado: ['Sin pagar', ui.aviso], pagado: ['Pagado', ui.ok], entregado: ['Entregado', ui.info], cancelado: ['Cancelado', ui.neutro] } as const;

export default async function Loteria() {
  await exigirFamilia('/mi-club/loteria');
  const { data } = await rpc<PortalLoteria>('retuerto_portal_loteria');
  if (!data) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar la lotería. Inténtalo de nuevo.</p>;
  return <>
    <div>
      <h1 className={styles.titulo}>Lotería del club</h1>
      <p className={styles.intro}>Compra aquí y recoge tus participaciones en el club. Con cada una ayudas a la cantera.</p>
    </div>
    {data.sorteos.length
      ? <div className={styles.tarjetas}>{data.sorteos.map(s => <CompraLoteria key={s.id} sorteo={s} />)}</div>
      : <p className={ui.empty}>Ahora mismo no hay lotería a la venta online.</p>}
    <p className={styles.legal}>Las participaciones las emite el club; el importe que juega se indica en cada una y la diferencia con el precio es un donativo para el club. Guarda tu participación: es el justificante para cobrar un premio.</p>

    <section className={ui.section} aria-labelledby="mis-pedidos">
      <h2 className={ui.sectionTitle} id="mis-pedidos">Mis compras</h2>
      {data.pedidos.length ? <ul className={ui.list}>{data.pedidos.map(p => <li key={p.id} className={ui.listItem} style={{ flexWrap: 'wrap' }}>
        <div>
          <p className={ui.listTitle}>{p.sorteo} · nº {p.numero}</p>
          <p className={ui.listMeta}>{p.unidades} × · {euros(p.importe_centimos)} · sorteo el {fecha(p.fecha_sorteo)}
            {p.premio_centimos != null && <strong> · {p.premio_centimos > 0 ? `Premio: ${euros(p.premio_centimos)}` : 'Sin premio'}</strong>}</p>
        </div>
        <span className={ui.actions}>
          <span className={`${ui.badge} ${ESTADO[p.estado][1]}`}>{ESTADO[p.estado][0]}</span>
          {p.estado === 'reservado' && p.cargo_id && <PagarAhora cargoId={p.cargo_id} etiqueta="Pagar" />}
        </span>
      </li>)}</ul> : <p className={ui.empty}>Todavía no has comprado lotería online.</p>}
    </section>
  </>;
}
