import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';
import type { Announcement } from './models';

const directory = path.join(process.cwd(), 'content', 'anuncios');

/** Día (AAAA-MM-DD) en Barakaldo: las fechas de los anuncios son fechas locales, no UTC. */
export const madridDay = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(date);

/** Solo enlaces http(s), mailto, tel y rutas internas («/…», pero no «//dominio», que sale fuera). */
export const safeHref = (href: string) => (/^(https?:|mailto:|tel:)/i.test(href) || /^\/(?![/\\])/.test(href) ? href : '#');

// Los anuncios los escribe el club en Markdown. El HTML incrustado se descarta.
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

/** Cabecera YAML sencilla: «clave: valor» y listas en línea «[a, b]». */
function parseFrontmatter(source: string): { meta: Record<string, string | string[]>; body: string } {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: source };
  const meta: Record<string, string | string[]> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (!pair) continue;
    const raw = pair[2].trim();
    meta[pair[1]] = raw.startsWith('[') && raw.endsWith(']')
      ? raw.slice(1, -1).split(',').map(item => item.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
      : raw.replace(/^["']|["']$/g, '');
  }
  return { meta, body: match[2] };
}

/** Solo imágenes del propio sitio (public/), nunca de fuera. */
export const safeImage = (src: string) => /^\/(?![/\\])[\w\-./]+\.(webp|avif|jpe?g|png)$/i.test(src) && !src.includes('..') ? src : undefined;

const text = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(', ') : value ?? '').trim();

/**
 * Lee content/anuncios/*.md. El nombre del archivo es el slug.
 * Los anuncios con «draft: true» o con fecha futura no se publican.
 */
export function readAnnouncements(now = new Date()): Announcement[] {
  if (!existsSync(directory)) return [];
  const today = madridDay(now);
  return readdirSync(directory)
    .filter(file => file.endsWith('.md') && !file.startsWith('_'))
    .map(file => {
      const { meta, body } = parseFrontmatter(readFileSync(path.join(directory, file), 'utf8'));
      const date = text(meta.date) || today;
      const firstParagraph = body.split(/\r?\n\s*\r?\n/).find(part => part.trim() && !part.trim().startsWith('#')) ?? '';
      return {
        slug: file.replace(/\.md$/, ''),
        title: text(meta.title) || file.replace(/\.md$/, ''),
        category: text(meta.category) || 'Club',
        date,
        excerpt: text(meta.excerpt) || firstParagraph.replace(/[*_#>`[\]]/g, '').replace(/\(.*?\)/g, '').trim().slice(0, 180),
        html: renderMarkdown(body),
        pinned: text(meta.pinned) === 'true',
        ...(text(meta.expires) ? { expires: text(meta.expires) } : {}),
        teamIds: Array.isArray(meta.teams) ? meta.teams : text(meta.teams) ? [text(meta.teams)] : [],
        ...(safeImage(text(meta.image)) ? { image: safeImage(text(meta.image)) } : {}),
        ...(text(meta.imageAlt) ? { imageAlt: text(meta.imageAlt) } : {}),
        ...(text(meta.caption) ? { caption: text(meta.caption) } : {}),
        author: text(meta.author) || 'Redacción SD Retuerto Sport',
        readingMinutes: Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200)),
        draft: text(meta.draft) === 'true',
      };
    })
    .filter(item => !item.draft && item.date <= today)
    .map(item => { const { draft, ...rest } = item; void draft; return rest; })
    .sort((a, b) => Number(b.pinned && !isExpired(b, today)) - Number(a.pinned && !isExpired(a, today)) || b.date.localeCompare(a.date));
}

export const isExpired = (item: Announcement, today = madridDay()) => Boolean(item.expires && item.expires < today);
