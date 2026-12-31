import type { Metadata } from 'next';
import { PanelAvisos } from '@/components/avisos';
import { equiposParaAvisos } from '@/lib/avisos/equipos';
import { TriangleAlert } from 'lucide-react';
import { portalInicio } from '@/components/gestion/portal/datos';
import { Notificaciones } from '@/components/gestion/portal/notificaciones';
import ui from '@/components/gestion/ui.module.css';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Notificaciones' };
export default async function NotificacionesPage() {
  await exigirFamilia('/mi-club/notificaciones');
  const inicio = await portalInicio();
  if (!inicio) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar las notificaciones. Inténtalo de nuevo.</p>;
  return <><Notificaciones lista={inicio.notificaciones} completa /><div style={{ marginTop: 22 }}><PanelAvisos equipos={await equiposParaAvisos()} /></div></>;
}
