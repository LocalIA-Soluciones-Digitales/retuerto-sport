import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { portalInicio } from '@/components/gestion/portal/datos';
import { JugadoresPanel } from '@/components/gestion/portal/jugadores-panel';
import ui from '@/components/gestion/ui.module.css';
import { exigirFamilia } from '@/lib/gestion/sesion';
export const metadata: Metadata = { title: 'Mis jugadores' };
export default async function Jugadores() {
  await exigirFamilia('/mi-club/jugadores');
  const inicio = await portalInicio();
  if (!inicio) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus jugadores. Inténtalo de nuevo.</p>;
  return <JugadoresPanel inicio={inicio} />;
}
