import type { Metadata } from 'next';
import { Tablon } from '@/components/gestion/club/tablon';
import { BotonAnadir } from '@/components/gestion/editor';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { cargarRecurso } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Tablón de anuncios' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/avisos');
  const { filas, opciones, error } = await cargarRecurso(RECURSOS.avisos);
  return <div className={ui.page}>
    <Cabecera titulo="Tablón de anuncios" sub="Anuncios para todas las familias, para un equipo o solo para el staff. Las familias los ven al momento en «Mi club».">
      {puedeEscribir(sesion, 'avisos') && <BotonAnadir clave="avisos" texto="Nuevo anuncio" opciones={opciones} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{error}</p>
      : <Tablon avisos={filas} opciones={opciones} puedeEscribir={puedeEscribir(sesion, 'avisos')} hoy={diaMadrid()} />}
  </div>;
}
