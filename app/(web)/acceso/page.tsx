import type { Metadata } from 'next';
import Link from 'next/link';
import { FlaskConical, KeyRound, TriangleAlert } from 'lucide-react';
import { AccesoForm } from '@/components/gestion/acceso-form';
import { BotonSalir, RecordarSesion } from '@/components/gestion/portal/sesion';
import ui from '@/components/gestion/ui.module.css';
import { clubContact } from '@/lib/club-info';
import { entrarLocal } from '@/lib/gestion/acciones';
import { PERFILES_LOCALES, PGLITE_ACTIVO } from '@/lib/gestion/dev-pglite';
import { gestionDisponible, obtenerSesion } from '@/lib/gestion/sesion';
import styles from './acceso.module.css';

export const metadata: Metadata = { title: 'Acceso', robots: { index: false } };
export const dynamic = 'force-dynamic';

const ERRORES: Record<string, string> = {
  enlace: 'El enlace ha caducado o ya se usó. Pide uno nuevo con «Es mi primera vez» o «He olvidado la contraseña».',
  configuracion: 'El acceso todavía no está configurado.',
  'sin-acceso': 'Tu email no está dado de alta en el club. Pulsa «No estoy dado de alta» para pedir el acceso.',
  'sin-familia': 'Tu email no está vinculado a ninguna familia. Pide a secretaría que lo añada como tutor.',
};

type Props = { searchParams: Promise<{ next?: string; error?: string; modo?: string }> };

export default async function Acceso({ searchParams }: Props) {
  const { next = '', error, modo } = await searchParams;
  const inicial = modo === 'primera' || modo === 'solicitar' || modo === 'olvidada' ? modo : 'entrar';
  const sesion = await obtenerSesion();
  return <>
    <div className="page-intro"><div><h1>Acceso</h1><p>Entra en Mi club o en el panel de gestión del club.</p></div></div>
    <div className={styles.wrap}>
    <RecordarSesion familia={sesion?.familia?.nombre ?? ''} />
    {process.env.RETUERTO_PORTAL_DEMO === '1' && <section className={ui.card}>
      <h2 className={ui.sectionTitle}>Prueba Mi club sin iniciar sesión</h2>
      <p className={ui.muted}>Explora el portal de una familia ficticia. No necesitas cuenta y ninguna gestión se envía al club.</p>
      <div className={ui.actions}><Link className={ui.btn} href="/mi-club-demo"><FlaskConical size={17} aria-hidden />Entrar en modo demostración</Link></div>
    </section>}
    {error && ERRORES[error] && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />{ERRORES[error]}</p>}

    {sesion ? <section className={ui.card}>
      <p className={ui.sectionTitle}>Has entrado como {sesion.staff?.nombre ?? sesion.familia?.tutor ?? sesion.email}</p>
      <div className={ui.actions} style={{ marginTop: 12 }}>
        {sesion.roles.length > 0 && <Link className={ui.btn} href="/gestion">Ir al panel de gestión</Link>}
        {sesion.familia && <Link className={sesion.roles.length ? ui.btnSec : ui.btn} href="/mi-club">Ir a Mi club</Link>}
        {!sesion.local && <Link className={ui.btnGhost} href="/acceso/contrasena"><KeyRound size={16} aria-hidden />Cambiar contraseña</Link>}
        <BotonSalir className={ui.btnGhost} />
      </div>
    </section> : PGLITE_ACTIVO ? <section className={ui.section}>
      <p className={ui.notice}><FlaskConical size={18} aria-hidden /><span><strong>Backend local de pruebas.</strong> Datos ficticios en memoria; se pierden al reiniciar. Elige un perfil para ver lo que ve cada persona.</span></p>
      <div className={ui.grid}>
        {PERFILES_LOCALES.map(p => <form key={p.clave} action={entrarLocal}>
          <input type="hidden" name="perfil" value={p.clave} />
          <input type="hidden" name="next" value={next} />
          <button className={`${ui.cardFlat} ${styles.perfil}`}><strong>{p.nombre}</strong><span>{p.detalle}</span></button>
        </form>)}
      </div>
      <AccesoForm next={next} inicial={inicial} contacto={clubContact} />
    </section> : gestionDisponible() ? <AccesoForm next={next} inicial={inicial} contacto={clubContact} />
    : <p className={ui.notice}><TriangleAlert size={18} aria-hidden />El acceso de familias y staff estará disponible muy pronto.</p>}
    </div>
  </>;
}
