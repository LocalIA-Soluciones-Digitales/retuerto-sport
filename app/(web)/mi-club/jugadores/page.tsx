import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { portalInicio, portalPagos } from '@/components/gestion/portal/datos';
import { JugadoresPanel } from '@/components/gestion/portal/jugadores-panel';
import ui from '@/components/gestion/ui.module.css';
import { getClubData } from '@/lib/club';
import { exigirFamilia } from '@/lib/gestion/sesion';
export const metadata: Metadata = { title: 'Mis jugadores' };
export default async function Jugadores() {
  await exigirFamilia('/mi-club/jugadores');
  const [inicio, pagos, club] = await Promise.all([portalInicio(), portalPagos(), getClubData()]);
  if (!inicio) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus jugadores. Inténtalo de nuevo.</p>;
  return <JugadoresPanel inicio={inicio} pagos={pagos} matches={club.matches} />;
}
