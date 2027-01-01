import type { Metadata } from 'next';
import { Boxes, Clock, PackageOpen, TriangleAlert } from 'lucide-react';
import { Inventario, Prestamos, type Material, type Prestamo } from '@/components/gestion/club/material';
import { BotonAnadir } from '@/components/gestion/editor';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Material' };

const PESTANAS = [['inventario', 'Inventario'], ['prestamos', 'Préstamos']] as const;
const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/material');
  const tab = pestana((await searchParams).tab, PESTANAS);
  const [mat, pre, ops] = await Promise.all([listar<Material>('material'), listar<Prestamo>('material_prestamos'), opciones(['material', 'equipos'])]);
  const hoy = diaMadrid(), material = mat.data ?? [], prestamos = pre.data ?? [], escribir = puedeEscribir(sesion, 'material'), error = mat.error ?? pre.error;
  const bajos = material.filter(m => m.cantidad < m.minimo || m.estado === 'reponer').length, fuera = prestamos.filter(p => !p.devuelto), tarde = fuera.filter(p => p.devolucion_prevista && p.devolucion_prevista < hoy).length;
  return <div className={ui.page}>
    <Cabecera titulo="Material" sub="Lo que hay en el almacén, lo que toca reponer y quién se ha llevado algo.">
      {escribir && <BotonAnadir clave="material" texto="Añadir material" opciones={{}} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'Artículos', valor: material.length, nota: 'En el inventario', color: '#1763c6', Icono: Boxes },
        { texto: 'Hay que reponer', valor: bajos, nota: bajos ? 'Por debajo del mínimo o gastados' : 'Nada que comprar', color: '#c62828', Icono: TriangleAlert, alerta: bajos > 0 },
        { texto: 'Prestado ahora', valor: fuera.length, nota: fuera.length ? 'Préstamos sin devolver' : 'Todo en el almacén', color: '#7c3aed', Icono: PackageOpen },
        { texto: 'Con retraso', valor: tarde, nota: tarde ? 'Ya tenían que haber vuelto' : 'Todo en plazo', color: '#b87708', Icono: Clock, alerta: tarde > 0 },
      ]} />
      <Pestanas base="/gestion/material" actual={tab} items={PESTANAS} />
      {tab === 'inventario' ? <Inventario material={material} prestamos={prestamos} opciones={ops} puedeEscribir={escribir} /> : <Prestamos prestamos={prestamos} opciones={ops} puedeEscribir={escribir} />}
    </>}
  </div>;
}
