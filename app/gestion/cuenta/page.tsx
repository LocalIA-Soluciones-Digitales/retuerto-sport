import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PanelAvisos } from '@/components/avisos';
import { equiposParaAvisos } from '@/lib/avisos/equipos';
import { CambiarContrasena } from '@/components/gestion/cuenta-form';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { obtenerSesion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Mi cuenta' };

export default async function Pagina() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect('/acceso?next=/gestion/cuenta');
  if (!sesion.roles.length) redirect(sesion.familia ? '/mi-club' : '/acceso?error=sin-acceso');
  return <div className={ui.page}>
    <Cabecera titulo="Mi cuenta" sub={sesion.email} />
    <div style={{ maxWidth: 640 }}><PanelAvisos equipos={await equiposParaAvisos()} /></div>
    <section className={ui.card} style={{ maxWidth: 520 }}>
      <h2 className={ui.sectionTitle} style={{ marginBottom: 12 }}>Cambiar la contraseña</h2>
      {sesion.local
        ? <p className={ui.notice}>En el backend local se entra eligiendo un perfil; no hay contraseñas.</p>
        : <CambiarContrasena email={sesion.email} />}
    </section>
  </div>;
}
