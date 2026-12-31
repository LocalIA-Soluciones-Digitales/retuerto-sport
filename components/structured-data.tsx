import { clubName, crest, iconPath } from '../lib/branding';
import { absoluteUrl } from '../lib/site';

/**
 * Datos estructurados del club (schema.org) para buscadores. Mismos datos que la
 * página «El club» (components/club-page.tsx): si cambian allí, cámbialos aquí.
 */
export function ClubStructuredData() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SportsOrganization',
    name: clubName,
    alternateName: 'Sociedad Deportiva Retuerto Sport',
    sport: 'Fútbol',
    foundingDate: '1923',
    url: absoluteUrl('/'),
    logo: absoluteUrl(crest?.src ?? iconPath('icon-512.png')),
    email: 'retuertosport@hotmail.com',
    address: { '@type': 'PostalAddress', streetAddress: 'Jose Vara Kalea, 2', postalCode: '48903', addressLocality: 'Barakaldo', addressRegion: 'Bizkaia', addressCountry: 'ES' },
    location: { '@type': 'SportsActivityLocation', name: 'Campo de fútbol de Ibarreta', address: 'Jose Vara Kalea, 2, 48903 Barakaldo, Bizkaia' },
    sameAs: [
      'https://www.instagram.com/sdretuertosport/',
      'https://www.facebook.com/pages/category/Amateur-Sports-Team/SD-Retuerto-Sport-111348787135020/',
      'https://x.com/SDRetuertoSport',
    ],
  };
  // JSON con «<» escapado: un texto nunca puede cerrar la etiqueta <script>.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
