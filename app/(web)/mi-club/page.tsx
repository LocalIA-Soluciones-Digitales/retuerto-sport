import { TriangleAlert } from 'lucide-react';
import { portalInicio, portalPagos } from '@/components/gestion/portal/datos';
import { InicioPanel } from '@/components/gestion/portal/inicio-panel';
import type { Evento, Inscripcion } from '@/components/gestion/portal/eventos';
import ui from '@/components/gestion/ui.module.css';
import { getClubData } from '@/lib/club';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export default async function MiClub({ searchParams }: { searchParams: Promise<{ jugador?: string; dia?: string }> }) {
  const { jugador, dia } = await searchParams;
  const sesion = await exigirFamilia();
  const [datos, pagos, club, loteria, eventos] = await Promise.all([
    portalInicio(),
    portalPagos(),
    getClubData(),
    rpc<{ sorteos: { id: string }[]; pedidos: { estado: string }[] }>('retuerto_portal_loteria').then(r => r.data),
    rpc<{ eventos: Evento[]; inscripciones: Inscripcion[] }>('retuerto_portal_eventos').then(r => r.data),
  ]);
  if (!datos) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus datos. Inténtalo de nuevo en un momento.</p>;
  return <InicioPanel tutor={sesion.familia.tutor} datos={datos} pagos={pagos} matches={club.matches} loteria={loteria} eventos={eventos} jugadorId={jugador} diaSeleccionado={dia} />;
}
