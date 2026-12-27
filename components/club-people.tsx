import Image from 'next/image';
import styles from './club-people.module.css';

/**
 * Quién es quién en el club. Datos tomados de sdretuertosport.es/directiva (fotos incluidas,
 * recortadas en public/directiva) y sdretuertosport.es/organigrama, a fecha de 2025/26.
 * Para cambiar a alguien basta con editar estas listas.
 */
interface Person { name: string; role: string; photo?: string }

/** Junta directiva: el órgano de gobierno del club, elegido por los socios. */
export const directiva: Person[] = [
  { name: 'Ángel María Pascual «Pascu»', role: 'Presidente', photo: 'angel-maria-pascual' },
  { name: 'José Antonio Camarena', role: 'Vicepresidente', photo: 'jose-antonio-camarena' },
  { name: 'Juan María de Bilbao', role: 'Secretario', photo: 'juan-maria-de-bilbao' },
  { name: 'Agustín Santamaría', role: 'Tesorero', photo: 'agustin-santamaria' },
  { name: 'Pedro María Angulo', role: 'Vocal', photo: 'pedro-maria-angulo' },
  { name: 'Iñaki Zaballa', role: 'Vocal', photo: 'inaki-zaballa' },
  { name: 'Vicente Ruiz', role: 'Vocal', photo: 'vicente-ruiz' },
  { name: 'Manuel Quintero', role: 'Vocal', photo: 'manuel-quintero' },
  { name: 'Pedro Mendigutxia', role: 'Vocal', photo: 'pedro-mendigutxia' },
  { name: 'Rafa Becerra', role: 'Vocal', photo: 'rafa-becerra' },
  { name: 'Juan Carlos Requena', role: 'Vocal', photo: 'juan-carlos-requena' },
  { name: 'Mirentxu Alonso Angulo', role: 'Vocal', photo: 'mirentxu-alonso-angulo' },
];

/** Organigrama deportivo: quién organiza el fútbol del día a día (equipos, entrenadores, captación). */
export const coordinacion: Person[] = [
  { name: 'Pedro García González', role: 'Director deportivo' },
  { name: 'Sergio Pouso Couso', role: 'Coordinador de fútbol escolar' },
  { name: 'Nabil Faouzi', role: 'Coordinador de fútbol escolar' },
  { name: 'Markel Machín Ontivero', role: 'Adjunto a coordinación' },
  { name: 'José Luis Romo', role: 'Coordinación de la escuelita' },
  { name: 'Iker Olazabal Jiménez', role: 'Captación' },
];

function initials(name: string) {
  return name.split(' ').filter(word => /^\p{Lu}/u.test(word)).slice(0, 2).map(word => word[0]).join('');
}

export function ClubPeople({ kicker }: { kicker: string }) {
  const [cargos, vocales] = [directiva.filter(p => p.role !== 'Vocal'), directiva.filter(p => p.role === 'Vocal')];
  return <section className={styles.section} aria-labelledby="directiva">
    <div className={styles.head}>
      <p className={styles.kicker}>{kicker}</p>
      <h2 id="directiva">Quién <em>es quién</em></h2>
      <p className={styles.lead}>La junta directiva gobierna el club; la coordinación deportiva organiza los equipos y el día a día en el campo.</p>
    </div>

    <div className={styles.group}>
      <h3 className={styles.groupTitle}>Junta directiva</h3>
      <ul className={`${styles.grid} ${styles.featured}`}>
        {cargos.map(person => <PersonCard key={person.name} person={person} />)}
      </ul>
      <ul className={styles.grid}>
        {vocales.map(person => <PersonCard key={person.name} person={person} />)}
      </ul>
    </div>

    <div className={styles.group} id="organigrama">
      <h3 className={styles.groupTitle}>Coordinación deportiva</h3>
      <ul className={styles.staff}>
        {coordinacion.map(person => <li key={person.name}>
          <span className={styles.avatar} aria-hidden>{initials(person.name)}</span>
          <div><p className={styles.name}>{person.name}</p><p className={styles.role}>{person.role}</p></div>
        </li>)}
      </ul>
    </div>
  </section>;
}

function PersonCard({ person }: { person: Person }) {
  return <li className={styles.card}>
    {person.photo
      ? <Image src={`/directiva/${person.photo}.webp`} alt="" width={480} height={600} sizes="(min-width: 760px) 240px, 45vw" className={styles.photo} />
      : <span className={`${styles.photo} ${styles.noPhoto}`} aria-hidden>{initials(person.name)}</span>}
    <p className={styles.role}>{person.role}</p>
    <p className={styles.name}>{person.name}</p>
  </li>;
}
