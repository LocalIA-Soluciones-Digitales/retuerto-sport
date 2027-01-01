import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CambiarContrasena } from '@/components/gestion/cuenta-form';
import ui from '@/components/gestion/ui.module.css';
import { entroConEnlace } from '@/lib/gestion/acceso';
import { obtenerSesion } from '@/lib/gestion/sesion';
import { supabaseUsuario } from '@/lib/gestion/supabase';
import styles from '../acceso.module.css';

export const metadata: Metadata = { title: 'Tu contraseña', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Crear o cambiar la contraseña (familias y staff). Aquí llegan los enlaces de «primera vez» y «olvidada». */
export default async function Contrasena() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect('/acceso?next=/acceso/contrasena');
  if (sesion.local) redirect('/acceso');
  if (!sesion.roles.length && !sesion.familia) redirect('/acceso?error=sin-acceso');
  const { data } = await (await supabaseUsuario())?.auth.getClaims() ?? {};
  const conEnlace = entroConEnlace(data?.claims?.amr);
  return <>
    <div className="page-intro"><div><h1>Tu contraseña</h1><p>{sesion.email}</p></div></div>
    <div className={styles.wrap}>
      <section className={`${ui.card} ${styles.form}`} style={{ width: '100%', maxWidth: 460 }} aria-label="Tu contraseña">
        <CambiarContrasena email={sesion.email} sinActual={conEnlace} />
        <Link className={ui.btnGhost} href="/acceso/entrar" style={{ marginTop: 8 }}>{conEnlace ? 'Continuar a mi cuenta' : 'Volver a mi cuenta'}</Link>
      </section>
    </div>
  </>;
}
