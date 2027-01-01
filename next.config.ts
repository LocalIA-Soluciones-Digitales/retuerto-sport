import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Política de seguridad de contenidos. Sin nonces para conservar el renderizado
 * estático/ISR (guía «Without Nonces» de Next.js): Next inserta scripts inline,
 * de ahí 'unsafe-inline'. La web no carga nada de otros dominios.
 * Al conectar Supabase o Stripe hay que añadir sus orígenes en connect-src / form-action.
 */
const csp = (script = '') => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}${script}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');
const contentSecurityPolicy = csp();

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const config: NextConfig = {
  // Sin la cabecera X-Powered-By: no anuncia el framework.
  poweredByHeader: false,
  // Los datos sincronizados y los anuncios se leen del disco en el servidor.
  outputFileTracingIncludes: {
    '/*': ['./public/**/*.{png,svg,PNG,SVG,webp,jpg,jpeg,WEBP,JPG,JPEG}', './data/fvf/season.json', './content/anuncios/**/*.md'],
  },
  // URL de la web antigua (sdretuertosport.es): siguen funcionando cuando el dominio apunte aquí.
  // Las clasificaciones viven ahora en la ficha de cada equipo.
  async redirects() {
    return [
      { source: '/directiva', destination: '/club#directiva', permanent: true },
      { source: '/organigrama', destination: '/club#organigrama', permanent: true },
      { source: '/clasificaciones', destination: '/equipos', permanent: true },
      // Páginas agrupadas (2026-12-29): Jugadores y Comparar son pestañas de Estadísticas; Familias, un apartado de El club;
      // cada servicio, un desplegable de /servicios; «La app del club» es /ajustes.
      { source: '/jugadores', destination: '/estadisticas?vista=jugadores', permanent: true },
      { source: '/comparar', destination: '/estadisticas?vista=comparar', permanent: true },
      { source: '/familias', destination: '/club#familias', permanent: true },
      { source: '/servicios/app', destination: '/ajustes', permanent: true },
      { source: '/servicios/:slug', destination: '/servicios#:slug', permanent: true },
    ];
  },
  // El lector de albaranes solo usa el motor WASM, sin las variantes WebGPU.
  turbopack: { resolveAlias: { 'onnxruntime-web': 'onnxruntime-web/wasm' } },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // El worker del lector de albaranes ejecuta WASM y se rige por la política de su propio fichero, no por la de la página.
      { source: '/_next/static/:path*', headers: [{ key: 'Content-Security-Policy', value: csp(" 'wasm-unsafe-eval'") }] },
      // Modelos y motor: llevan la versión en la URL.
      { source: '/ocr/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Fichas de jugadores y comparador: fuera de los buscadores (también por metadatos).
      { source: '/jugadores/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/comparar', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      // El service worker debe revalidarse siempre para que las retiradas de datos lleguen a los dispositivos.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
    ];
  },
};

export default config;
