import type { Metadata } from 'next';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { portalPagos } from '@/components/gestion/portal/datos';
import { PagarPendientes } from '@/components/gestion/portal/pagos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { euros, fecha } from '@/lib/gestion/formato';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Pagos' };

const METODO: Record<string, string> = { online: 'Online', efectivo: 'Efectivo', transferencia: 'Transferencia', remesa: 'Recibo domiciliado', bizum: 'Bizum', tarjeta: 'Tarjeta' };

type Props = { searchParams: Promise<{ pago?: string }> };

export default async function Pagos({ searchParams }: Props) {
  await exigirFamilia('/mi-club/pagos');
  const { pago } = await searchParams;
  const datos = await portalPagos();
  if (!datos) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus pagos. Inténtalo de nuevo.</p>;
  const pendientes = datos.cargos.filter(c => c.estado === 'pendiente');
  const pagados = datos.cargos.filter(c => c.estado === 'pagado');
  return <>
    <div>
      <h1 className={styles.titulo}>Pagos</h1>
      <p className={styles.intro}>Cuotas, lotería, tienda, eventos y fisio: todo lo que tienes pendiente con el club, en un solo sitio.</p>
    </div>
    {pago === 'ok' && <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden /><span><strong>Pago recibido por el banco.</strong> Lo estamos confirmando; en unos segundos aparecerá como pagado (recarga la página si no lo ves).</span></p>}
    {pago === 'cancelado' && <p className={ui.notice} role="status"><Info size={18} aria-hidden />Has salido del pago sin pagar. No se ha cobrado nada.</p>}

    {pendientes.length
      ? <PagarPendientes cargos={pendientes} instrucciones={datos.instrucciones} />
      : <p className={ui.success}><CircleCheck size={18} aria-hidden />No tienes nada pendiente. ¡Gracias!</p>}

    <section className={ui.section} aria-labelledby="historial">
      <h2 className={ui.sectionTitle} id="historial">Pagos hechos</h2>
      {pagados.length ? <ul className={ui.list}>{pagados.map(c => <li key={c.id} className={ui.listItem}>
        <div><p className={ui.listTitle}>{c.concepto}</p><p className={ui.listMeta}>{fecha(c.pagado_at)} · {METODO[c.metodo ?? ''] ?? c.metodo}</p></div>
        <span className={styles.importe}>{euros(c.importe_centimos)}</span>
      </li>)}</ul> : <p className={ui.empty}>Todavía no hay pagos registrados.</p>}
    </section>
  </>;
}
