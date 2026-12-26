import type { Metadata } from 'next';
import { Usuarios, type Usuario } from '@/components/gestion/admin/usuarios';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Usuarios y roles' };

export default async function Pagina() {
  await exigirSeccion('/gestion/usuarios');
  const { data, error } = await rpc<Usuario[]>('retuerto_usuarios_listar');
  const usuarios = (data ?? []).map(u => ({ ...u, roles: u.roles ?? [] })).sort((a, b) => Number(b.activo) - Number(a.activo) || (a.nombre || a.email).localeCompare(b.nombre || b.email, 'es'));
  return <div className={ui.page}>
    <Cabecera titulo="Usuarios y roles" sub="Quién entra en el panel y qué puede hacer. Una persona puede tener varios roles. Las familias no se dan de alta aquí: entran en «Mi club» con el correo de su ficha." />
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p> : <Usuarios usuarios={usuarios} />}
  </div>;
}
