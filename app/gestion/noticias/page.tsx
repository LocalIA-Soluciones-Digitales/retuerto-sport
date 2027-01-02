import type { Metadata } from 'next';
import { Noticias } from '@/components/gestion/club/noticias';
import { BotonAnadir } from '@/components/gestion/editor';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { cargarRecurso } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Noticias de la web' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/noticias');
  const { filas, opciones, error } = await cargarRecurso(RECURSOS.noticias);
  const hoy = diaMadrid();
  return <div className={ui.page}>
    <Cabecera titulo="Noticias de la web" sub="Salen en la portada y en la página Noticias, y las ve cualquiera. Lo que es solo para las familias va en el tablón de anuncios.">
      {puedeEscribir(sesion, 'noticias') && <BotonAnadir clave="noticias" texto="Nueva noticia" opciones={opciones} fijos={{ fecha: hoy }} />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{error}</p>
      : <Noticias noticias={filas} opciones={opciones} puedeEscribir={puedeEscribir(sesion, 'noticias')} hoy={hoy} />}
  </div>;
}
