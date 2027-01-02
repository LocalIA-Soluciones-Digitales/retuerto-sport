import type { Metadata } from 'next';
import { clubName, crest, iconPath } from './branding';

/**
 * URL pública de la web. Se configura con NEXT_PUBLIC_SITE_URL en Vercel cuando
 * se conecte el dominio definitivo; mientras, la del despliegue actual.
 */
export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://retuerto-sport.vercel.app/');

export const absoluteUrl = (path: string) => new URL(path, siteUrl).toString();

const ogImage = { url: iconPath('icon-512.png'), width: 512, height: 512, alt: crest ? `Escudo de ${clubName}` : `Icono de ${clubName}` };

/**
 * Metadatos de una página con URL canónica y Open Graph propios.
 * Next.js fusiona los metadatos de cada segmento de forma superficial: si la página no
 * define su propio `openGraph`, hereda el de la raíz y todas se comparten con el mismo título.
 */
export function pageMetadata({ title, description, path, type = 'website', publishedTime, image }: {
  title?: string;
  description?: string;
  path: string;
  type?: 'website' | 'article' | 'profile';
  publishedTime?: string;
  /** Foto al compartir el enlace. Sin ella, el escudo. */
  image?: string;
}): Metadata {
  const shareTitle = title ? `${title} · ${clubName}` : clubName;
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    openGraph: {
      type,
      locale: 'es_ES',
      siteName: clubName,
      url: path,
      title: shareTitle,
      ...(description ? { description } : {}),
      images: [image ? { url: image } : ogImage],
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: shareTitle, ...(description ? { description } : {}) },
  };
}
