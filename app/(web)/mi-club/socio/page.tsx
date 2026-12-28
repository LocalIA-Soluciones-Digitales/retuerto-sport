import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { SocioPanel, type PortalSocio } from '@/components/gestion/portal/socio-panel';
import ui from '@/components/gestion/ui.module.css';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';
export const metadata: Metadata = { title: 'Socio' };
export default async function Socio() {
  await exigirFamilia('/mi-club/socio');
  const { data } = await rpc<PortalSocio>('retuerto_portal_socio');
  if (!data) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus datos de socio. Inténtalo de nuevo.</p>;

  return <SocioPanel data={data} />;
}
