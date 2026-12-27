import type { Metadata } from 'next';
import { CLUB_EMAIL, Pendiente, REGISTRO } from '../../../components/legal';

export const metadata: Metadata = { title: 'Aviso legal', description: 'Titular del sitio web y condiciones de uso.' };

/**
 * BORRADOR. Completar los campos marcados y revisarlo con asesoría jurídica antes de publicarlo.
 * Art. 10 de la Ley 34/2002 (LSSI-CE).
 */
export default function AvisoLegal() {
  return <>
    <div className="page-intro"><div><h1>Aviso legal</h1><p>Titular del sitio web y condiciones de uso.</p></div></div>
    <article className="prose">
      <h2>Titular del sitio web</h2>
      <p>En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico:</p>
      <ul>
        <li>Denominación: Sociedad Deportiva Retuerto Sport.</li>
        <li>NIF: <Pendiente />.</li>
        <li>Domicilio social: <Pendiente />, Barakaldo (Bizkaia).</li>
        <li>Inscripción: Registro de Entidades Deportivas del País Vasco, número {REGISTRO}.</li>
        <li>Correo electrónico: <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>.</li>
      </ul>

      <h2>Objeto</h2>
      <p>Este sitio informa sobre la actividad deportiva del club: equipos, calendario, resultados, clasificaciones y noticias.</p>

      <h2>Procedencia de los datos deportivos</h2>
      <p>Los calendarios, resultados y clasificaciones proceden de la web pública de la Federación Vizcaína de Fútbol <Pendiente>autorización de reutilización</Pendiente>. Pueden contener errores o retrasos; la información oficial es la que publica la Federación.</p>

      <h2>Propiedad intelectual e industrial</h2>
      <p>Los textos, el diseño y el escudo de la SD Retuerto Sport pertenecen al club o se utilizan con licencia. Los escudos de otros clubes son propiedad de sus titulares y se muestran solo para identificar a los equipos <Pendiente>autorización</Pendiente>. Fotografías: <Pendiente>autor y licencia</Pendiente>.</p>

      <h2>Responsabilidad</h2>
      <p>El club no se hace responsable del contenido de los sitios web externos enlazados.</p>

      <h2>Retirada de contenidos</h2>
      <p>Si apareces en este sitio, o aparece tu hijo o hija, y quieres que retiremos un dato o una imagen, escríbenos a <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>.</p>

      <h2>Legislación aplicable</h2>
      <p>Este sitio se rige por la legislación española.</p>
    </article>
  </>;
}
