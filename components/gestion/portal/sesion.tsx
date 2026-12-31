'use client';

import { useEffect } from 'react';
import { LogOut } from 'lucide-react';
import { CampoAvisosSalir } from '../../avisos';
import { setMiClub } from '../../nav';
import { salir } from '@/lib/gestion/acciones';

/**
 * Apunta en este navegador que la familia ha entrado, para que la cabecera de toda la web
 * enseñe «Mi club» en vez de «Acceso». Es solo una pista visual: el acceso real lo da la sesión.
 */
export function RecordarSesion({ familia }: { familia: string }) {
  useEffect(() => { setMiClub(familia); }, [familia]);
  return null;
}

/** Cierra la sesión y borra la pista de la cabecera. */
export function BotonSalir({ className }: { className?: string }) {
  return <form action={salir} onSubmit={() => setMiClub('')}>
    <CampoAvisosSalir />
    <button className={className}><LogOut size={15} aria-hidden />Salir</button>
  </form>;
}
