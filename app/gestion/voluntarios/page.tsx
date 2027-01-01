import type { Metadata } from 'next';
import { CalendarClock, HandHeart, ShieldAlert, UserRoundX } from 'lucide-react';
import { AnadirVoluntariado, Personas, Turnos, type Turno, type Voluntario } from '@/components/gestion/club/voluntarios';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { vigencia } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid, fechaCorta } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Voluntariado' };

const PESTANAS = [['turnos', 'Turnos'], ['personas', 'Personas']] as const;
const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/voluntarios');
  const tab = pestana((await searchParams).tab, PESTANAS);
  const [vol, tur, ops] = await Promise.all([listar<Voluntario>('voluntarios'), listar<Turno>('turnos'), opciones(['familias', 'voluntarios'])]);
  const hoy = diaMadrid(), voluntarios = vol.data ?? [], turnos = tur.data ?? [], escribir = puedeEscribir(sesion, 'turnos'), error = vol.error ?? tur.error;
  const proximos = turnos.filter(t => diaMadrid(new Date(t.inicio)) >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio)), libres = proximos.filter(t => !t.voluntario_id);
  const activos = voluntarios.filter(v => v.activo), sinVigencia = activos.filter(v => ['falta', 'caducado'].includes(vigencia(v.certificado_caduca, hoy))).length;
  return <div className={ui.page}>
    <Cabecera titulo="Voluntariado" sub="Quién ayuda en cada turno y si tiene al día el certificado de delitos sexuales.">{escribir && <AnadirVoluntariado opciones={ops} />}</Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'Sin cubrir', valor: libres.length, nota: libres[0] ? `El primero, ${fechaCorta(libres[0].inicio)}` : 'Todo cubierto', color: '#c62828', Icono: UserRoundX, alerta: libres.length > 0 },
        { texto: 'Próximos turnos', valor: proximos.length, nota: `${proximos.length - libres.length} con persona`, color: '#1763c6', Icono: CalendarClock },
        { texto: 'Personas voluntarias', valor: activos.length, nota: 'Activas', color: '#157a43', Icono: HandHeart },
        { texto: 'Certificado sin vigencia', valor: sinVigencia, nota: sinVigencia ? 'Obligatorio con menores' : 'Todos al día', color: '#b87708', Icono: ShieldAlert, alerta: sinVigencia > 0 },
      ]} />
      <Pestanas base="/gestion/voluntarios" actual={tab} items={PESTANAS} />
      {tab === 'turnos' ? <Turnos turnos={turnos} voluntarios={voluntarios} opciones={ops} puedeEscribir={escribir} /> : <Personas voluntarios={voluntarios} turnos={turnos} opciones={ops} puedeEscribir={escribir} />}
    </>}
  </div>;
}
