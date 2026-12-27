'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { TriangleAlert } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import ui from '../ui.module.css';

/** Botón para pedir el alta como socio. Secretaría la revisa en el panel. */
export function SolicitarSocio() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const enviar = () => empezar(async () => {
    const r = await accion('retuerto_portal_solicitar_socio', { p_mensaje: mensaje });
    if (!r.ok) return setError(r.error ?? 'No se ha podido enviar la solicitud.');
    setError('');
    router.refresh();
  });
  return <div className={ui.section}>
    <div className={ui.field}>
      <label className={ui.label} htmlFor="socio-mensaje">¿Quieres decirle algo al club? (opcional)</label>
      <textarea id="socio-mensaje" className={ui.textarea} value={mensaje} onChange={e => setMensaje(e.target.value)} maxLength={500} rows={3} />
    </div>
    <div className={ui.actions}><button className={ui.btn} onClick={enviar} disabled={pendiente}>{pendiente ? 'Enviando…' : 'Quiero hacerme socio'}</button></div>
    {error && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{error}</p>}
  </div>;
}
