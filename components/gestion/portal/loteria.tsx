'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { euros, fecha } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import { PagarAhora } from './pagos';
import styles from './portal.module.css';

export interface Sorteo {
  id: string; nombre: string; numero: string; fecha_sorteo: string; formato: 'decimo' | 'participacion';
  precio_centimos: number; juega_centimos: number; max_por_compra: number; disponibles: number;
}

export function CompraLoteria({ sorteo: s }: { sorteo: Sorteo }) {
  const router = useRouter();
  const maximo = Math.min(s.max_por_compra, s.disponibles);
  const [cantidad, setCantidad] = useState(Math.min(1, maximo));
  const [error, setError] = useState('');
  const [compra, setCompra] = useState<{ cargo_id: string; importe_centimos: number } | null>(null);
  const [pendiente, empezar] = useTransition();
  const unidad = s.formato === 'decimo' ? ['décimo', 'décimos'] : ['participación', 'participaciones'];

  const comprar = () => empezar(async () => {
    const r = await accion<{ cargo_id: string; importe_centimos: number }>('retuerto_portal_comprar_loteria', { p_sorteo_id: s.id, p_unidades: cantidad });
    if (!r.ok) return setError(r.error ?? 'No se ha podido hacer la compra.');
    setError('');
    setCompra(r.data ?? null);
    router.refresh();
  });

  return <article className={styles.tarjeta}>
    <div className={styles.filaEntre}>
      <h3>{s.nombre}</h3>
      <span className={ui.muted} style={{ fontSize: 14 }}>Sorteo el {fecha(s.fecha_sorteo)}</span>
    </div>
    <div className={styles.numero} aria-label={`Número ${s.numero.split('').join(' ')}`}>{s.numero}</div>
    <dl className={styles.datos}>
      <div><dt>Precio</dt><dd>{euros(s.precio_centimos)}</dd></div>
      <div><dt>Juega</dt><dd>{euros(s.juega_centimos)}</dd></div>
      <div><dt>Quedan</dt><dd>{s.disponibles}</dd></div>
    </dl>
    {compra ? <div className={ui.section}>
      <p className={ui.success} role="status"><CircleCheck size={18} aria-hidden />Reservadas {cantidad} {cantidad === 1 ? unidad[0] : unidad[1]} por {euros(compra.importe_centimos)}. Recógelas en el club.</p>
      <div className={ui.actions}>
        <PagarAhora cargoId={compra.cargo_id} />
        <Link className={ui.btnSec} href="/mi-club/pagos">Pagar en el club</Link>
        <button className={ui.btnGhost} onClick={() => setCompra(null)}>Comprar más</button>
      </div>
    </div> : maximo < 1 ? <p className={ui.notice}>Agotado. Pregunta en el club por si quedan devoluciones.</p> : <>
      <div className={styles.filaEntre}>
        <div className={styles.stepper} role="group" aria-label={`Cantidad de ${unidad[1]}`}>
          <button type="button" onClick={() => setCantidad(c => Math.max(1, c - 1))} disabled={cantidad <= 1} aria-label="Una menos">−</button>
          <output aria-live="polite">{cantidad}</output>
          <button type="button" onClick={() => setCantidad(c => Math.min(maximo, c + 1))} disabled={cantidad >= maximo} aria-label="Una más">+</button>
        </div>
        <span className={styles.precio}>{euros(cantidad * s.precio_centimos)}</span>
      </div>
      <button className={ui.btn} onClick={comprar} disabled={pendiente}>{pendiente ? 'Reservando…' : `Comprar ${cantidad} ${cantidad === 1 ? unidad[0] : unidad[1]}`}</button>
      <p className={ui.help}>Máximo {s.max_por_compra} por compra.</p>
    </>}
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
  </article>;
}
