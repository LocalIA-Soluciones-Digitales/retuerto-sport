import Link from 'next/link';
import { ArrowLeft, ArrowRight, Clock, Link2, Pin } from 'lucide-react';
import { Crest } from './players';
import styles from './news.module.css';
import { dateLabel } from '../lib/dates';
import { absoluteUrl } from '../lib/site';
import { Fotos } from './galeria';
import type { Announcement, Team } from '../lib/models';

const url = (item: Announcement) => `/anuncios/${item.slug}`;
const longDate = (date: string) => dateLabel(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Foto de la noticia o, si no tiene, un fondo con el escudo para que la portada no quede vacía. */
function Cover({ item, eager = false, className = '' }: { item: Announcement; eager?: boolean; className?: string }) {
  if (item.image) {
    // eslint-disable-next-line @next/next/no-img-element -- fotos ya reducidas: las de public/fotos y las que sube el club
    return <img src={item.image} alt={item.imageAlt ?? ''} className={`${styles.cover} ${className}`} loading={eager ? 'eager' : 'lazy'} decoding="async" {...(eager ? { fetchPriority: 'high' as const } : {})} />;
  }
  return <span className={`${styles.cover} ${styles.coverEmpty} ${className}`} aria-hidden><Crest name="Retuerto" club size={72} /></span>;
}

function Kicker({ item }: { item: Announcement }) {
  return <p className={styles.kicker}>{item.pinned && <Pin size={12} aria-hidden />}<span>{item.category}</span></p>;
}

function Meta({ item }: { item: Announcement }) {
  return <p className={styles.meta}><time dateTime={item.date}>{dateLabel(item.date, { day: 'numeric', month: 'short', year: 'numeric' })}</time><span aria-hidden>·</span><span><Clock size={12} aria-hidden /> {item.readingMinutes} min</span></p>;
}

/** Portada de noticias: la principal a lo grande y el resto en rejilla, como la sección de un periódico. */
export function NewsIndex({ items }: { items: Announcement[] }) {
  if (!items.length) return <p className="empty">Todavía no hay noticias publicadas.</p>;
  const [lead, ...rest] = items;
  return <div className={styles.index}>
    <article className={styles.lead}>
      <Link href={url(lead)} className={styles.leadMedia} tabIndex={-1} aria-hidden><Cover item={lead} eager /></Link>
      <div className={styles.leadText}>
        <Kicker item={lead} />
        <h2><Link href={url(lead)}>{lead.title}</Link></h2>
        <p className={styles.leadExcerpt}>{lead.excerpt}</p>
        <Meta item={lead} />
        <Link href={url(lead)} className={styles.readMore}>Leer la noticia <ArrowRight size={15} aria-hidden /></Link>
      </div>
    </article>
    {rest.length > 0 && <>
      <h2 className={styles.sectionTitle}>Más noticias</h2>
      <div className={styles.grid}>{rest.map(item => <article key={item.slug} className={styles.card}>
        <Link href={url(item)} className={styles.cardMedia} tabIndex={-1} aria-hidden><Cover item={item} /></Link>
        <Kicker item={item} />
        <h3><Link href={url(item)}>{item.title}</Link></h3>
        <p>{item.excerpt}</p>
        <Meta item={item} />
      </article>)}</div>
    </>}
  </div>;
}

/** Compartir sin scripts de terceros: enlaces directos a WhatsApp, X y Facebook. */
function Share({ item }: { item: Announcement }) {
  const link = absoluteUrl(url(item));
  const text = encodeURIComponent(`${item.title} · SD Retuerto Sport`);
  const target = encodeURIComponent(link);
  return <div className={styles.share} aria-label="Compartir">
    <span>Compartir</span>
    <a href={`https://wa.me/?text=${text}%20${target}`} target="_blank" rel="noopener noreferrer" aria-label="Compartir por WhatsApp">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" /></svg>
    </a>
    <a href={`https://twitter.com/intent/tweet?text=${text}&url=${target}`} target="_blank" rel="noopener noreferrer" aria-label="Compartir en X">
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden><path fill="currentColor" d="M17.8 2h3.4l-7.4 8.5L22.5 22h-6.8l-5.3-7-6.1 7H.9l7.9-9.1L.5 2h7l4.8 6.4L17.8 2zm-1.2 18h1.9L6.5 3.9H4.5L16.6 20z" /></svg>
    </a>
    <a href={`https://www.facebook.com/sharer/sharer.php?u=${target}`} target="_blank" rel="noopener noreferrer" aria-label="Compartir en Facebook">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path fill="currentColor" d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.5 1.6-1.5h1.7V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.4H7.7V14h2.7v8h3.1z" /></svg>
    </a>
    <a href={link} aria-label="Enlace a la noticia"><Link2 size={15} aria-hidden /></a>
  </div>;
}

/** Noticia completa con maquetación de periódico. */
export function NewsArticle({ item, others, teams }: { item: Announcement; others: Announcement[]; teams: Team[] }) {
  const related = teams.filter(team => item.teamIds.includes(team.id));
  return <>
    <Link className="back" href="/anuncios"><ArrowLeft size={17} /> Noticias</Link>
    <article className={styles.article}>
      <header className={styles.head}>
        <Kicker item={item} />
        <h1>{item.title}</h1>
        {item.excerpt && <p className={styles.standfirst}>{item.excerpt}</p>}
        <div className={styles.byline}>
          <Crest name="Retuerto" club size={40} />
          <div className={styles.author}>
            <strong>{item.author}</strong>
            <span><time dateTime={item.date}>{longDate(item.date)}</time> · {item.readingMinutes} min de lectura</span>
          </div>
          <Share item={item} />
        </div>
      </header>
      {item.image && <figure className={styles.hero}>
        <Cover item={item} eager />
        {item.caption && <figcaption>{item.caption}</figcaption>}
      </figure>}
      <div className={styles.layout}>
        <div>
          <div className={styles.body} dangerouslySetInnerHTML={{ __html: item.html }} />
          {item.photos && item.photos.length > 0 && <div className={styles.photos}><Fotos urls={item.photos} titulo={item.title} /></div>}
        </div>
        <aside className={styles.aside}>
          {related.length > 0 && <section>
            <h2>Equipos</h2>
            <ul className={styles.teams}>{related.map(team => <li key={team.id}><Link href={`/equipos/${team.id}`}><Crest name="Retuerto" club size={22} /> {team.name} <ArrowRight size={14} aria-hidden /></Link></li>)}</ul>
          </section>}
          <section>
            <h2>Últimas noticias</h2>
            {others.length
              ? <ol className={styles.latest}>{others.slice(0, 5).map((other, index) => <li key={other.slug}>
                <span className={styles.latestNum}>{index + 1}</span>
                <Link href={url(other)}><small>{other.category}</small>{other.title}</Link>
              </li>)}</ol>
              : <p className={styles.asideEmpty}>Pronto habrá más noticias del club.</p>}
          </section>
          <section className={styles.asideCta}>
            <h2>Sigue al Retuerto</h2>
            <p>Partidos, resultados y clasificaciones de todos los equipos, al día.</p>
            <Link href="/partidos">Ver partidos <ArrowRight size={14} aria-hidden /></Link>
          </section>
        </aside>
      </div>
      <footer className={styles.foot}><Share item={item} /></footer>
    </article>
    {others.length > 0 && <section className={styles.more}>
      <h2 className={styles.sectionTitle}>Sigue leyendo</h2>
      <div className={styles.grid}>{others.slice(0, 3).map(other => <article key={other.slug} className={styles.card}>
        <Link href={url(other)} className={styles.cardMedia} tabIndex={-1} aria-hidden><Cover item={other} /></Link>
        <Kicker item={other} />
        <h3><Link href={url(other)}>{other.title}</Link></h3>
        <Meta item={other} />
      </article>)}</div>
    </section>}
  </>;
}
