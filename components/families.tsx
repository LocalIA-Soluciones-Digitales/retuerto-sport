import Link from 'next/link';
import { ArrowUpRight, CalendarPlus, ListOrdered, MapPin } from 'lucide-react';
import { dateLabel } from '../lib/dates';
import { categoryColor } from '../lib/insights';
import type { Category, Match } from '../lib/models';
import type { TeamRow } from '../lib/team-rows';
import { clubContact, mapsUrl } from './club-info';
import { TeamJump } from './team-jump';
import styles from './families.module.css';

const rivalOf = (match: Match) => match.clubSide === 'home' ? match.away : match.home;
const when = (match: Match) => match.date
  ? dateLabel(match.date, match.timeTbd ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + (match.timeTbd ? ' · hora por confirmar' : '')
  : 'Fecha por confirmar';

/**
 * Guía para familias: reúne en una página lo que una familia necesita a lo largo de la temporada.
 * Todo sale de datos ya publicados (federación y web del club); lo que el club no ha publicado
 * (requisitos de inscripción, cuotas, horarios de entrenamiento) no se inventa: se remite al contacto.
 */
export function Families({ rows, categories }: { rows: TeamRow[]; categories: Category[] }) {
  const groups = [...categories].sort((a, b) => b.order - a.order)
    .map(category => ({ category, rows: rows.filter(row => row.team.categoryId === category.id) }))
    .filter(group => group.rows.length);
  return <div className={styles.page}>
    <p className={styles.lead}>Todo lo que necesitas para seguir la temporada de tu hijo o hija: cuándo y dónde juega, cómo tener sus partidos en el móvil y con quién hablar en el club. Para pagos, lotería o citas con el fisio, entra en <Link href="/mi-club">Mi club</Link> con tu email.</p>

    <TeamJump teams={rows.map(row => row.team)} categories={categories} label="Busca su equipo" />

    <h2 className="sr-only" id="familias-pasos">Tres pasos para seguir a su equipo</h2>
    <ol className={styles.steps} aria-labelledby="familias-pasos">
      <li><h3>Encuentra su equipo</h3><p>Abajo están todos los equipos por categoría, con su próximo partido.</p></li>
      <li><h3>Añade sus partidos al calendario</h3><p>Con «Añadir al calendario» se guardan en el móvil todos los partidos publicados del equipo.</p></li>
      <li><h3>Márcalo como favorito</h3><p>Con la estrella (en Equipos o en su ficha; solo uno), la portada te enseña su próximo partido, su último resultado y su puesto (se queda guardado en el móvil). <Link href="/ajustes">Instala la web como app</Link> para tenerla a mano.</p></li>
    </ol>

    <section className={styles.section} aria-labelledby="equipos-familias">
      <h2 id="equipos-familias">Equipos y próximos partidos</h2>
      <p>Horarios publicados por la Federación Vizcaína de Fútbol. Suelen confirmarse a mitad de semana; si pone «hora por confirmar», vuelve a mirarlo más adelante.</p>
      <div className={styles.categories}>
        {groups.map(({ category, rows: list }) => <section key={category.id} className={styles.category} style={{ '--cat': categoryColor[category.id] } as React.CSSProperties} aria-labelledby={`fam-${category.id}`}>
          <h3 id={`fam-${category.id}`}>{category.name}</h3>
          <ul className={styles.teams}>
            {list.map(({ team, next, competition }) => <li key={team.id} className={styles.team}>
              <h4><Link href={`/equipos/${team.id}`}>{team.name}</Link></h4>
              <p className={styles.next}><b>Próximo partido</b>{next
                ? <>{when(next)} · {next.clubSide === 'home' ? 'en casa contra' : 'en el campo de'} {rivalOf(next)}{next.venue && next.venue !== 'Por confirmar' ? ` (${next.venue})` : ''}</>
                : <span className={styles.none}>Sin partidos publicados por ahora</span>}</p>
              {competition && <p className={styles.none}>{competition}</p>}
              <p className={styles.actions}>
                <Link href={`/partidos?equipo=${team.id}`}><ListOrdered size={16} aria-hidden /> Agenda<span className="sr-only"> de {team.name}</span></Link>
                <a href={`/calendario/${team.id}.ics`} download={`${team.id}.ics`}><CalendarPlus size={16} aria-hidden /> Añadir al calendario<span className="sr-only"> los partidos de {team.name}</span></a>
              </p>
            </li>)}
          </ul>
        </section>)}
      </div>
    </section>

    <section className={styles.section} aria-labelledby="familias-club">
      <h2 id="familias-club">Hablar con el club</h2>
      <div className={styles.info}>
        <div>
          <h3>Inscripciones y dudas</h3>
          <p>Para apuntar a un niño o una niña, preguntar por plazas o resolver cualquier duda, contacta con el área que le corresponda. {clubContact.hours}.</p>
          <dl>
            <dt>Fútbol federado (infantiles, cadetes, juveniles y aficionados)</dt><dd><a href={clubContact.federated.href}>{clubContact.federated.label}</a></dd>
            <dt>Fútbol escolar (prebenjamines, benjamines y alevines)</dt><dd><a href={clubContact.school.href}>{clubContact.school.label}</a></dd>
            <dt>Correo</dt><dd><a href={`mailto:${clubContact.email}`}>{clubContact.email}</a></dd>
          </dl>
          <p>Los plazos de inscripción se publican en <Link href="/anuncios">Anuncios</Link>.</p>
        </div>
        <div>
          <h3>Protección del menor</h3>
          <p>El club cuenta con un Delegado de Protección al Menor, al que pueden dirigirse las familias y los propios jugadores de forma confidencial.</p>
          <p><a href={clubContact.form}>Contactar a través de la web del club <ArrowUpRight size={14} aria-hidden /></a></p>
        </div>
        <div>
          <h3>Dónde jugamos</h3>
          <p>Los partidos en casa se juegan en el campo de Ibarreta (hierba artificial): Jose Vara Kalea, 2, 48903 Barakaldo. El campo de cada partido fuera de casa aparece en su ficha.</p>
          <p><a href={mapsUrl}><MapPin size={14} aria-hidden /> Cómo llegar a Ibarreta</a></p>
        </div>
        <div>
          <h3>El club</h3>
          <p>La SD Retuerto Sport es el club del barrio de Retuerto desde 1923. Conoce su historia y sus instalaciones.</p>
          <p><Link href="/club">Más sobre el club</Link></p>
        </div>
      </div>
    </section>
  </div>;
}
