'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { fechaCorta } from '@/lib/gestion/formato';
import ui from '../ui.module.css';

export interface Pregunta { id: string; pregunta: string; veces: number; ultima_at: string }

export function Preguntas({ preguntas }: { preguntas: Pregunta[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const quitar = (id: string) => iniciar(async () => {
    setError(null);
    const r = await accion('retuerto_asistente_quitar', { p_id: id });
    if (!r.ok) setError(r.error ?? 'No se ha podido quitar.'); else router.refresh();
  });
  if (!preguntas.length) return <p className={ui.empty}>No hay preguntas sin contestar.</p>;
  return <>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    <div className={ui.tableWrap}><table className={ui.table}>
      <thead><tr><th scope="col">Pregunta</th><th scope="col">Veces</th><th scope="col">Última vez</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
      <tbody>{preguntas.map(p => <tr key={p.id}>
        <td className={ui.ancho}><span className={ui.strong}>{p.pregunta}</span></td>
        <td data-label="Veces">{p.veces}</td>
        <td data-label="Última vez" className={ui.nowrap}>{fechaCorta(p.ultima_at)}</td>
        <td><button type="button" className={`${ui.btnSec} ${ui.small}`} disabled={pendiente} onClick={() => quitar(p.id)} aria-label={`Quitar: ${p.pregunta}`}><Check size={15} aria-hidden />Quitar</button></td>
      </tr>)}</tbody>
    </table></div>
  </>;
}
