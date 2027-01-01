import type { Metadata } from 'next';
import { Accesos, type Datos } from '@/components/gestion/admin/accesos';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { LISTA_ROLES } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Solicitudes de acceso' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/accesos');
  const { data, error } = await rpc<Datos>('retuerto_acceso_listar');
  const admin = sesion.roles.includes('admin');
  // Lo mismo que exige Postgres en retuerto_acceso_resolver.
  const roles = admin || sesion.roles.includes('presidencia') ? LISTA_ROLES.filter(r => admin || (r !== 'admin' && r !== 'fisio')) : [];
  return <div className={ui.page}>
    <Cabecera titulo="Solicitudes de acceso" sub="Personas que han pedido entrar en la web. Al aceptar se crea su ficha y les llega un correo para elegir contraseña." />
    {data ? <Accesos datos={data} roles={roles} /> : <p className={ui.alert} role="alert">{mensajeError(error)}</p>}
  </div>;
}
