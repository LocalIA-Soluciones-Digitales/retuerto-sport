import type { Metadata } from 'next';
import { Ajustes, type Ajuste } from '@/components/gestion/admin/ajustes';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Ajustes' };

export default async function Pagina() {
  await exigirSeccion('/gestion/ajustes');
  const { data, error } = await rpc<Ajuste[]>('retuerto_admin_listar', { p_tabla: 'ajustes' });
  return <div className={ui.page}>
    <Cabecera titulo="Ajustes" sub="Valores generales del club. Cada cambio queda en el registro de cambios." />
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p> : <Ajustes ajustes={data ?? []} />}
  </div>;
}
