import type { Metadata } from 'next';
import { ListaJugadores } from '@/components/gestion/club/jugadores';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import type { EquipoPanel } from '@/lib/gestion/categorias';
import { cargarRecurso } from '@/lib/gestion/datos';
import { RECURSOS } from '@/lib/gestion/recursos';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Jugadores' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const sesion = await exigirSeccion('/gestion/jugadores');
  const [{ equipo }, { filas, opciones, error }, equipos] = await Promise.all([
    searchParams,
    cargarRecurso(RECURSOS.jugadores),
    rpc<EquipoPanel[]>('retuerto_admin_listar', { p_tabla: 'equipos', p_filtros: {} }),
  ]);
  return <div className={ui.page}>
    <Cabecera titulo="Jugadores" sub="Fichas de jugadores por equipo. Pulsa una para ver o cambiar sus datos; el estado médico lo actualiza fisioterapia." />
    {error ? <p className={ui.alert} role="alert">{error}</p>
      : <ListaJugadores jugadores={filas} equipos={equipos.data ?? []} opciones={opciones} puedeEscribir={puedeEscribir(sesion, 'jugadores')}
        equipoInicial={equipos.data?.some(e => e.id === equipo) ? equipo : undefined} />}
  </div>;
}
