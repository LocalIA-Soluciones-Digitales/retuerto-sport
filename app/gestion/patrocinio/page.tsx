import type { Metadata } from 'next';
import { CalendarClock, Handshake, MessagesSquare, PiggyBank } from 'lucide-react';
import { BotonAnadir } from '@/components/gestion/editor';
import { Patrocinadores } from '@/components/gestion/economia/patrocinio';
import { diasEntre } from '@/components/gestion/economia/apuntes';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { estadoPatrocinio, type Patrocinador } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, euros } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Patrocinio' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/patrocinio');
  const { data, error } = await rpc<Patrocinador[]>('retuerto_admin_listar', { p_tabla: 'patrocinadores', p_filtros: {} });
  const lista = data ?? [], hoy = diaMadrid(), escribir = puedeEscribir(sesion, 'patrocinadores');
  const en = (e: string) => lista.filter(p => estadoPatrocinio(p, hoy) === e), suma = (l: Patrocinador[]) => l.reduce((a, p) => a + p.importe_centimos, 0);
  const activos = en('activo'), hablando = en('negociando'), sinImporte = activos.filter(p => !p.importe_centimos).length;
  const vencen = activos.filter(p => p.fin && diasEntre(hoy, p.fin) <= 60), vencidos = en('vencido');
  return <div className={ui.page}>
    <Cabecera titulo="Patrocinio" sub="Las empresas que apoyan al club: qué aportan, qué se les da a cambio y cuándo toca renovar.">
      {escribir && <BotonAnadir clave="patrocinadores" texto="Añadir patrocinador" opciones={{}} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'Patrocinadores activos', valor: activos.length, nota: vencidos.length ? `${vencidos.length} con el acuerdo vencido` : 'Ningún acuerdo vencido', color: '#157a43', Icono: Handshake },
        { texto: 'Aportan', valor: euros(suma(activos)), nota: sinImporte ? `Falta apuntar el importe de ${sinImporte}` : 'Acuerdos activos', color: '#1763c6', Icono: PiggyBank },
        { texto: 'Vencen en 60 días', valor: vencen.length, nota: vencen.length ? vencen.map(p => p.nombre).slice(0, 2).join(', ') : 'Ninguno por ahora', color: '#b87708', Icono: CalendarClock, alerta: vencen.length > 0 },
        { texto: 'En conversación', valor: hablando.length, nota: hablando.length ? `${euros(suma(hablando))} en juego` : 'Nadie pendiente', color: '#7c3aed', Icono: MessagesSquare },
      ]} />
      <Patrocinadores patrocinadores={lista} puedeEscribir={escribir} />
    </>}
  </div>;
}
