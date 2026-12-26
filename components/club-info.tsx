import { ArrowUpRight, Landmark, Mail, MapPin, Share2 } from 'lucide-react';

const socials = [
  ['Facebook', 'https://www.facebook.com/pages/category/Amateur-Sports-Team/SD-Retuerto-Sport-111348787135020/'],
  ['Instagram', 'https://www.instagram.com/sdretuertosport/'],
  ['X', 'https://x.com/SDRetuertoSport'],
] as const;

export function ClubInfo() {
  return <div className="settings-grid club-info">
    <section className="panel">
      <h2><Landmark aria-hidden="true" size={21} /> Historia</h2>
      <p>Fundada en <strong>1923</strong>, la Sociedad Deportiva Retuerto Sport está ligada al barrio de Retuerto, en Barakaldo. En 2023 cumplió un siglo de historia.</p>
      <p>El club debutó en Tercera División en la temporada 2009/10 y volvió a ascender en la 2012/13. Su fútbol base formó a jugadores como el portero Iñaki Lafuente, que después pasó a la cantera del Athletic Club.</p>
      <p><a href="https://www.sdretuertosport.es/historia">Historia en la web del club</a></p>
    </section>
    <section className="panel">
      <h2><MapPin aria-hidden="true" size={21} /> Instalaciones</h2>
      <p><strong>Campo de fútbol de Ibarreta</strong></p>
      <address>Jose Vara Kalea, 2<br />48903 Barakaldo, Bizkaia</address>
      <p>El campo es de césped artificial y tiene un aforo de 822 personas, según la ficha del club.</p>
      <p><a href="https://www.sdretuertosport.es/instalaciones">Ficha y ubicación de Ibarreta</a></p>
    </section>
    <section className="panel">
      <h2><Mail aria-hidden="true" size={21} /> Contacto</h2>
      <p>Horario de atención de lunes a viernes, de 18:00 a 20:00.</p>
      <ul className="club-contacts">
        <li><a href="mailto:retuertosport@hotmail.com">retuertosport@hotmail.com</a></li>
        <li>Fútbol federado <a href="tel:+34665710582">665 71 05 82</a></li>
        <li>Fútbol escolar <a href="tel:+34688617190">688 61 71 90</a></li>
      </ul>
      <p><a href="https://www.sdretuertosport.es/contacto">Formulario de contacto del club</a></p>
    </section>
    <section className="panel">
      <h2><Share2 aria-hidden="true" size={21} /> Enlaces oficiales</h2>
      <ul className="club-links">
        {[['Web oficial', 'https://www.sdretuertosport.es/'], ...socials].map(([name, url]) =>
          <li key={name}><a href={url}>{name}<ArrowUpRight aria-hidden="true" size={15} /></a></li>
        )}
      </ul>
      <p>Número de registro deportivo <strong>CD0000434</strong>.</p>
      <p><a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a></p>
    </section>
  </div>;
}
