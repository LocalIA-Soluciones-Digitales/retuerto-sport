import type { Metadata } from 'next';
import Link from 'next/link';
import { CLUB_EMAIL, Pendiente } from '../../../components/legal';

export const metadata: Metadata = { title: 'Privacidad', description: 'Cómo trata el club los datos personales y qué derechos tienes.' };

/**
 * BORRADOR. Completar los campos marcados y revisarlo con asesoría jurídica antes de publicarlo.
 * Arts. 13 y 14 RGPD; art. 11 LOPDGDD. Debe describir lo que la web hace de verdad:
 * si cambian los datos publicados o los proveedores, hay que actualizarla.
 */
export default function Privacidad() {
  return <>
    <div className="page-intro"><div><h1>Privacidad</h1><p>Cómo trata el club los datos personales y qué derechos tienes.</p></div></div>
    <article className="prose">
      <h2>Responsable del tratamiento</h2>
      <p>Sociedad Deportiva Retuerto Sport, NIF <Pendiente />, con domicilio en <Pendiente />. Contacto para protección de datos: <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a> <Pendiente>confirmar el correo oficial</Pendiente>.</p>

      <h2>Visitantes de la web</h2>
      <p>Nuestro proveedor de alojamiento registra automáticamente la dirección IP, la fecha y hora, la página visitada y el navegador. Lo usamos para servir la web y mantenerla segura, por nuestro interés legítimo (art. 6.1.f RGPD). Esos registros se conservan <Pendiente>plazo de Vercel</Pendiente>.</p>
      <p><strong>Esta web no utiliza cookies ni herramientas de analítica o publicidad.</strong> Guarda en tu navegador (almacenamiento local) tu equipo favorito, tus pronósticos, si has cerrado el aviso de instalación y, si entras en Mi club, el nombre de tu familia para enseñarlo en la cabecera, solo para ofrecerte esas funciones. Esa información no sale de tu dispositivo, salvo tu equipo favorito si activas los avisos, y puedes borrarla desde la configuración del navegador. Si instalas la aplicación, se guarda una copia de las páginas visitadas para que funcione sin conexión.</p>

      <h2>Avisos en el móvil</h2>
      <p>Si activas los avisos, guardamos la dirección de envío que genera tu navegador, los avisos y equipos que eliges y, si has entrado con tu cuenta del club, a qué cuenta pertenece el dispositivo. Los usamos solo para enviarte lo que has pedido, con tu consentimiento (art. 6.1.a RGPD), que puedes retirar cuando quieras en <Link href="/ajustes#avisos">Avisos y app</Link>: al desactivarlos borramos esos datos. Los avisos se entregan cifrados a través del servicio de tu navegador (Google, Apple, Mozilla o Microsoft) y no incluyen el nombre del jugador ni datos de salud.</p>

      <h2>Asistente de la web</h2>
      <p>Si el asistente no entiende una pregunta, guardamos su texto para mejorarlo, sin tu cuenta, tu dirección IP ni tu dispositivo, y quitando los emails, teléfonos y documentos que detectamos. Se borra a los 90 días de la última vez que se hizo. No escribas datos personales en el chat.</p>

      <h2>Jugadores y jugadoras</h2>
      <p>La web muestra el calendario, los resultados y las clasificaciones de todos los equipos del club. Solo en los equipos de categoría absoluta (mayores de edad) publicamos además el nombre, el dorsal y las estadísticas deportivas de cada jugador (partidos, minutos y goles). Esos datos se obtienen de las actas públicas de la Federación Vizcaína de Fútbol (art. 14 RGPD).</p>
      <ul>
        <li><strong>Finalidad:</strong> informar de la actividad deportiva del club.</li>
        <li><strong>Base jurídica:</strong> el interés legítimo del club en difundir su actividad deportiva (art. 6.1.f RGPD).</li>
        <li><strong>Menores de edad:</strong> no publicamos datos individuales de jugadores de categorías inferiores. Si en el futuro se publicaran, sería solo con el consentimiento del propio menor si tiene 14 años o más, o de sus padres o tutores si tiene menos (arts. 7 y 92 LOPDGDD).</li>
        <li><strong>Conservación:</strong> durante la temporada en curso y <Pendiente>meses</Pendiente> después.</li>
        <li><strong>Oposición:</strong> puedes pedir en cualquier momento que retiremos tus datos escribiendo a <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>. Los retiraremos en un plazo máximo de <Pendiente>días</Pendiente>.</li>
      </ul>

      <h2>Contacto con el club</h2>
      <p>Si nos escribes o nos llamas, usamos tus datos solo para responderte. Los conservamos el tiempo necesario para atender tu consulta.</p>

      <h2>Solicitudes de acceso</h2>
      <p>Si pides acceso a Mi club o al panel, guardamos tu nombre, tu email, tu relación con el club y, si lo das, tu teléfono. Solo los ven la junta y secretaría, que los usan para comprobar quién eres y crear tu cuenta. Puedes pedir que los borremos en cualquier momento.</p>

      <h2>Fotografías</h2>
      <p>Solo publicamos imágenes en las que aparezcan menores reconocibles con la autorización de sus padres o tutores. Para pedir la retirada de una foto, escríbenos a <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>.</p>

      <h2>Proveedores</h2>
      <p>Utilizamos los servicios de Vercel Inc. (alojamiento de la web) y GitHub Inc. (código y procesos automáticos de actualización), que tratan datos por cuenta del club. Ambos pueden tratar datos en Estados Unidos, al amparo del Marco de Privacidad de Datos UE-EE. UU. o de cláusulas contractuales tipo <Pendiente>verificar para cada proveedor</Pendiente>. No cedemos datos a terceros salvo obligación legal.</p>

      <h2>Tus derechos</h2>
      <p>Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad escribiendo a <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>. Te responderemos en el plazo de un mes. Si no estás de acuerdo con nuestra respuesta, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">www.aepd.es</a>).</p>
    </article>
  </>;
}
