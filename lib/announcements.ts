import { Marked } from 'marked';
import type { Announcement } from './models';

/** Día (AAAA-MM-DD) en Barakaldo: las fechas de los anuncios son fechas locales, no UTC. */
export const madridDay = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(date);

/** Solo enlaces http(s), mailto, tel y rutas internas («/…», pero no «//dominio», que sale fuera). */
export const safeHref = (href: string) => (/^(https?:|mailto:|tel:)/i.test(href) || /^\/(?![/\\])/.test(href) ? href : '#');

// Las noticias las escribe el club en el panel con formato Markdown. El HTML incrustado se descarta.
const markdown = new Marked({ gfm: true, breaks: true });
markdown.use({
  renderer: {
    html: () => '',
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      const safe = safeHref(href);
      const external = /^https?:/i.test(safe);
      return `<a href="${safe.replace(/"/g, '&quot;')}"${external ? ' rel="noopener noreferrer" target="_blank"' : ''}>${text}</a>`;
    },
    image: () => '',
  },
});

/** Markdown del club a HTML seguro: sin HTML incrustado, sin imágenes y solo con enlaces permitidos. */
export const renderMarkdown = (body: string) => markdown.parse(body, { async: false }) as string;

/** Fila que devuelve retuerto_servicio_noticias. */
export interface FilaNoticia {
  slug: string; titulo: string; resumen: string; cuerpo: string; categoria: string; fecha: string; fotos: string[]; foto_web: string | null;
  pie_foto: string; firma: string; destacada: boolean; portada_hasta: string | null; equipos: string[];
}
export const urlFotoNoticia = (id: string) => `/api/noticias/foto/${id}`;

/** Sin resumen escrito se usa el primer párrafo, sin marcas de formato. */
const primerParrafo = (cuerpo: string) => (cuerpo.split(/\r?\n\s*\r?\n/).find(p => p.trim() && !p.trim().startsWith('#')) ?? '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`[\]]/g, '').trim().slice(0, 180);

/** De la base de datos a lo que pinta la web: primero las destacadas que no han caducado y luego por fecha. */
export function toAnnouncements(filas: FilaNoticia[], today = madridDay()): Announcement[] {
  const items = filas.map((n): Announcement => {
    const image = n.fotos[0] ? urlFotoNoticia(n.fotos[0]) : n.foto_web ?? undefined;
    return {
      slug: n.slug, title: n.titulo, category: n.categoria, date: n.fecha, excerpt: n.resumen || primerParrafo(n.cuerpo), html: renderMarkdown(n.cuerpo),
      pinned: n.destacada, ...(n.portada_hasta ? { expires: n.portada_hasta } : {}), teamIds: n.equipos,
      ...(image ? { image, imageAlt: n.pie_foto || n.titulo } : {}), ...(image && n.pie_foto ? { caption: n.pie_foto } : {}),
      photos: n.fotos.slice(1).map(urlFotoNoticia), author: n.firma,
      readingMinutes: Math.max(1, Math.round(n.cuerpo.split(/\s+/).filter(Boolean).length / 200)),
    };
  });
  return items.sort((a, b) => Number(b.pinned && !isExpired(b, today)) - Number(a.pinned && !isExpired(a, today)) || b.date.localeCompare(a.date));
}

export const isExpired = (item: Announcement, today = madridDay()) => Boolean(item.expires && item.expires < today);
