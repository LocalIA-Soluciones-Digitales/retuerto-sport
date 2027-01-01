import type { Metadata } from 'next';
import { Clock, Eye, FileCheck2, TriangleAlert } from 'lucide-react';
import { Documentacion } from '@/components/gestion/club/documentos';
import type { Hijo } from '@/components/gestion/club/familias';
import { BotonAnadir } from '@/components/gestion/editor';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { situacionDoc, type Documento, type SituacionDoc } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { ordenarEquipos, type EquipoPanel } from '@/lib/gestion/categorias';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Documentación' };

const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/documentos');
  const [doc, jug, equ, ops] = await Promise.all([listar<Documento>('documentos'), listar<Hijo>('jugadores'), listar<EquipoPanel>('equipos'), opciones(['jugadores'])]);
  const hoy = diaMadrid(), escribir = puedeEscribir(sesion, 'documentos'), error = doc.error ?? jug.error;
  const activos = new Set((jug.data ?? []).filter(j => j.activo).map(j => j.id)), docs = (doc.data ?? []).filter(d => activos.has(d.jugador_id));
  const n = (...x: SituacionDoc[]) => docs.filter(d => x.includes(situacionDoc(d, hoy))).length;
  const bien = n('bien', 'pronto'), mal = n('caducado', 'rechazado'), pronto = n('pronto'), faltan = n('pendiente'), revisar = n('revisar');
  return <div className={ui.page}>
    <Cabecera titulo="Documentación" sub="Licencias, reconocimientos médicos y autorizaciones de cada jugador. Pulsa una casilla para ver o cambiar el documento.">
      {escribir && <BotonAnadir clave="documentos" texto="Añadir documento" opciones={ops} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'En regla', valor: bien, nota: docs.length ? `${Math.round(bien / docs.length * 100)} % de ${docs.length} apuntados` : 'Nada apuntado', color: '#157a43', Icono: FileCheck2 },
        { texto: 'Caducados o rechazados', valor: mal, nota: mal ? 'Hay que pedirlos otra vez' : 'Ninguno', color: '#c62828', Icono: TriangleAlert, alerta: mal > 0 },
        { texto: 'Pendientes', valor: faltan, nota: pronto ? `Y ${pronto} caducan en 30 días` : 'Sin entregar', color: '#b87708', Icono: Clock, alerta: faltan > 0 },
        { texto: 'Por revisar', valor: revisar, nota: revisar ? 'Entregados, falta validarlos' : 'Todo revisado', color: '#1763c6', Icono: Eye, alerta: revisar > 0 },
      ]} />
      <Documentacion documentos={docs} jugadores={jug.data ?? []} equipos={ordenarEquipos((equ.data ?? []).filter(e => e.activo))} opciones={ops} puedeEscribir={escribir} />
    </>}
  </div>;
}
