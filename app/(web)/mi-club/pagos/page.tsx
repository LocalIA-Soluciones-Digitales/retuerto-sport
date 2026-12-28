import type { Metadata } from 'next';
import { Info, TriangleAlert } from 'lucide-react';
import { portalPagos } from '@/components/gestion/portal/datos';
import { PagosPanel } from '@/components/gestion/portal/pagos';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Pagos' };


type Props = { searchParams: Promise<{ pago?: string }> };

export default async function Pagos({ searchParams }: Props) {
  await exigirFamilia('/mi-club/pagos');
  const { pago } = await searchParams;
  const datos = await portalPagos();
  if (!datos) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus pagos. Inténtalo de nuevo.</p>;
  return <>
    <div>
      <h1 className={styles.titulo}>Pagos</h1>
      <p className={styles.intro}>Cuotas, lotería, tienda, eventos y fisio: todo lo que tienes pendiente con el club, en un solo sitio.</p>
    </div>
    {pago === 'ok' && <p className={ui.notice} role="status"><Info size={18} aria-hidden /><span><strong>Has vuelto de la pasarela de pago.</strong> Si se completó el cobro, aparecerá en el historial cuando el club reciba la confirmación. Consulta el estado antes de volver a pagar.</span></p>}
    {pago === 'cancelado' && <p className={ui.notice} role="status"><Info size={18} aria-hidden />Has salido de la pantalla de pago. Revisa el estado de tus cargos aquí.</p>}

    <PagosPanel cargos={datos.cargos} instrucciones={datos.instrucciones} />
  </>;
}
