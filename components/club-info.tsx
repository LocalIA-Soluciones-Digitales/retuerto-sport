import { ArrowUpRight } from 'lucide-react';
import { ClubMark } from './club-mark';
import { ClubPeople } from './club-people';
import styles from './club-info.module.css';

// Fuentes: sdretuertosport.es (historia e instalaciones) y Wikipedia. Solo datos en los que coinciden.
const timeline = [
  ['1923', 'Nace el club del barrio', 'Se funda la Sociedad Deportiva Retuerto Sport, ligada al barrio de Retuerto, en Barakaldo. Durante más de ocho décadas compite en las categorías regionales de Bizkaia.'],
  ['2009', 'Campeón de División de Honor', 'El primer equipo gana la División de Honor de Bizkaia y consigue el primer ascenso de su historia a Tercera División.'],
  ['2009/10', 'Debut en categoría nacional', 'Primera temporada del club en Tercera División, compitiendo con los equipos más fuertes de Euskadi.'],
  ['2012/13', 'Segundo ascenso', 'Subcampeón de liga y vencedor de la promoción: el Retuerto vuelve a Tercera División.'],
  ['2023', 'Cien años de fútbol', 'El club cumple un siglo desde su fundación, con la cantera como seña de identidad.'],
] as const;

const alumni = [
  ['Javier Luke', 'Debutó en categoría regional con el Retuerto y llegó a Primera División.'],
  ['Jabo', 'Javier Sa Pasarin. De Ibarreta a Primera División.'],
  ['Iñaki Lafuente', 'Portero formado en la base del club. Dio el salto a la cantera del Athletic Club.'],
] as const;

const links = [
  ['Web oficial', 'https://www.sdretuertosport.es/'],
  ['Instagram', 'https://www.instagram.com/sdretuertosport/'],
  ['Facebook', 'https://www.facebook.com/pages/category/Amateur-Sports-Team/SD-Retuerto-Sport-111348787135020/'],
  ['X', 'https://x.com/SDRetuertoSport'],
] as const;

export const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=Campo+de+f%C3%BAtbol+de+Ibarreta+Jose+Vara+Kalea+2+Barakaldo';

/** Contacto institucional publicado por el club en sdretuertosport.es (teléfonos por área, no personales). */
export const clubContact = {
  hours: 'De lunes a viernes, de 18:00 a 20:00',
  email: 'retuertosport@hotmail.com',
  federated: { label: '665 71 05 82', href: 'tel:+34665710582' },
  school: { label: '688 61 71 90', href: 'tel:+34688617190' },
  form: 'https://www.sdretuertosport.es/contacto',
} as const;

export function ClubInfo({ crest, photo, teamCount, categories, familias }: { crest: string | null; photo: string; teamCount: number; categories: string[]; familias?: React.ReactNode }) {
  const years = new Date().getFullYear() - 1923;
  return <div className={styles.page}>
    <header className={styles.hero} style={{ '--club-photo': `url("${photo}")` } as React.CSSProperties}>
      <div className={styles.heroInner}>
        <p className={styles.eyebrow}><ClubMark crest={crest} size={34} /> Sociedad Deportiva · Barakaldo, Bizkaia</p>
        <h1 className={styles.heroTitle}>Un siglo de fútbol <em>en Retuerto.</em></h1>
        <p className={styles.heroLead}>Desde 1923, el club del barrio. Rojiblanco, de cantera y con casa en Ibarreta.</p>
      </div>
      <dl className={styles.facts}>
        <div><dt>Fundación</dt><dd>1923</dd></div>
        <div><dt>Años de historia</dt><dd>{years}</dd></div>
        <div><dt>Equipos esta temporada</dt><dd>{teamCount}</dd></div>
        <div><dt>Aforo de Ibarreta</dt><dd>822</dd></div>
      </dl>
    </header>

    <section className={styles.section} aria-labelledby="historia">
      <div className={styles.sectionHead}>
        <p className={styles.kicker}>01 · Historia</p>
        <h2 id="historia">De los campos regionales <em>a Tercera División</em></h2>
      </div>
      <ol className={styles.timeline}>
        {timeline.map(([year, title, text]) => <li key={year}>
          <span className={styles.year}>{year}</span>
          <div><h3>{title}</h3><p>{text}</p></div>
        </li>)}
      </ol>
    </section>

    <section className={styles.section} aria-labelledby="cantera">
      <div className={styles.sectionHead}>
        <p className={styles.kicker}>02 · Cantera</p>
        <h2 id="cantera">Formamos <em>futbolistas</em></h2>
        <p className={styles.sectionLead}>{teamCount} equipos federados{categories.length ? `: ${categories.join(', ').toLowerCase()}` : ''}. Del barrio han salido jugadores que llegaron a lo más alto.</p>
      </div>
      <ul className={styles.alumni}>
        {alumni.map(([name, text], index) => <li key={name}>
          <span className={styles.alumniIndex}>{String(index + 1).padStart(2, '0')}</span>
          <h3>{name}</h3><p>{text}</p>
        </li>)}
      </ul>
      <div className={styles.kit}>
        <span className={styles.stripes} aria-hidden />
        <div><h3>Los colores</h3><p>Camiseta a rayas verticales rojas y blancas, pantalón y medias negras.</p></div>
      </div>
    </section>

    <section className={styles.section} aria-labelledby="ibarreta">
      <div className={styles.sectionHead}>
        <p className={styles.kicker}>03 · Instalaciones</p>
        <h2 id="ibarreta">Campo de <em>Ibarreta</em></h2>
      </div>
      <div className={styles.venue}>
        <div className={styles.venuePhoto} style={{ backgroundImage: `url("${photo}")` }} role="img" aria-label="Campo de fútbol de Ibarreta" />
        <div>
          <dl className={styles.specs}>
            <div><dt>Superficie</dt><dd>Césped artificial</dd></div>
            <div><dt>Terreno de juego</dt><dd>98 × 58 m</dd></div>
            <div><dt>Aforo</dt><dd>822 personas</dd></div>
            <div><dt>Titularidad</dt><dd>Federación Vizcaína de Fútbol</dd></div>
          </dl>
          <address className={styles.address}>Jose Vara Kalea, 2<br />48903 Barakaldo, Bizkaia</address>
          <a className={styles.textLink} href={mapsUrl}>Cómo llegar <ArrowUpRight size={16} aria-hidden /></a>
        </div>
      </div>
    </section>

    <ClubPeople kicker="04 · El club por dentro" />

    {familias && <section className={styles.section} aria-labelledby="familias">
      <div className={styles.sectionHead}>
        <p className={styles.kicker}>05 · Familias</p>
        <h2 id="familias">Guía <em>para familias</em></h2>
      </div>
      {familias}
    </section>}

    <section className={styles.section} aria-labelledby="contacto">
      <div className={styles.sectionHead}>
        <p className={styles.kicker}>{familias ? '06' : '05'} · Contacto</p>
        <h2 id="contacto">Habla <em>con el club</em></h2>
        <p className={styles.sectionLead}>Atención {clubContact.hours.toLowerCase()}.{familias && <> ¿Tienes un hijo o hija en el club? Mira la <a href="#familias">guía para familias</a>.</>}</p>
      </div>
      <div className={styles.contact}>
        <dl className={styles.specs}>
          <div><dt>Correo</dt><dd><a href={`mailto:${clubContact.email}`}>{clubContact.email}</a></dd></div>
          <div><dt>Fútbol federado</dt><dd><a href={clubContact.federated.href}>{clubContact.federated.label}</a></dd></div>
          <div><dt>Fútbol escolar</dt><dd><a href={clubContact.school.href}>{clubContact.school.label}</a></dd></div>
          <div><dt>Formulario</dt><dd><a href={clubContact.form}>sdretuertosport.es/contacto</a></dd></div>
        </dl>
        <ul className={styles.links}>
          {links.map(([name, url]) => <li key={name}><a href={url}>{name}<ArrowUpRight size={18} aria-hidden /></a></li>)}
        </ul>
      </div>
      <p className={styles.registry}>Entidad inscrita en el <a href="https://www.euskadi.eus/gobierno-vasco/-/entidad/s-d-retuerto-sport/">Registro de Entidades Deportivas de Euskadi</a> con el número CD0000434.</p>
    </section>
  </div>;
}
