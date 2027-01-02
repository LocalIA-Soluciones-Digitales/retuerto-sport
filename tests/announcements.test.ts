import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isExpired, madridDay, renderMarkdown, safeHref, toAnnouncements, type FilaNoticia } from '../lib/announcements';

test('la fecha de los anuncios es la de Barakaldo, no la UTC', () => {
  // 23:30 UTC del 31 de diciembre = 00:30 del 1 de enero en Madrid (invierno, UTC+1).
  assert.equal(madridDay(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  // 22:30 UTC del 30 de junio = 00:30 del 1 de julio en Madrid (verano, UTC+2).
  assert.equal(madridDay(new Date('2027-06-30T22:30:00Z')), '2027-07-01');
  assert.equal(madridDay(new Date('2027-03-10T12:00:00Z')), '2027-03-10');
});

test('un anuncio caduca al día siguiente de su fecha de caducidad', () => {
  const item = { slug: 'a', title: 'A', category: 'Club', date: '2027-01-01', excerpt: '', html: '', pinned: true, teamIds: [], author: 'Redacción', readingMinutes: 1, expires: '2027-01-15' };
  assert.equal(isExpired(item, '2027-01-15'), false);
  assert.equal(isExpired(item, '2027-01-16'), true);
  assert.equal(isExpired({ ...item, expires: undefined }, '2099-01-01'), false);
});

test('noticias: primero la destacada vigente, la foto subida manda y el resumen sale del texto si falta', () => {
  const fila = (slug: string, x: Partial<FilaNoticia> = {}): FilaNoticia => ({ slug, titulo: slug, resumen: '', cuerpo: '## Sub\n\nHola **a** [todos](/equipos).', categoria: 'Club', fecha: '2027-01-01', fotos: [], foto_web: '/fotos/duelo.webp', pie_foto: '', firma: 'F', destacada: false, portada_hasta: null, equipos: [], ...x });
  const l = toAnnouncements([fila('nueva', { fecha: '2027-01-05' }), fila('caducada', { destacada: true, portada_hasta: '2027-01-02' }), fila('fija', { destacada: true, fotos: ['a', 'b'] })], '2027-01-06');
  assert.deepEqual(l.map(n => n.slug), ['fija', 'nueva', 'caducada']);
  assert.equal(l[0].image, '/api/noticias/foto/a');
  assert.deepEqual(l[0].photos, ['/api/noticias/foto/b']);
  assert.equal(l[1].image, '/fotos/duelo.webp');
  assert.equal(l[1].excerpt, 'Hola a todos.');
});

test('solo se permiten enlaces http(s), mailto, tel y rutas internas', () => {
  assert.equal(safeHref('https://www.fvf-bff.eus/'), 'https://www.fvf-bff.eus/');
  assert.equal(safeHref('mailto:club@example.org'), 'mailto:club@example.org');
  assert.equal(safeHref('tel:+34944000000'), 'tel:+34944000000');
  assert.equal(safeHref('/partidos'), '/partidos');
  assert.equal(safeHref('javascript:alert(1)'), '#');
  assert.equal(safeHref('JaVaScRiPt:alert(1)'), '#');
  assert.equal(safeHref('data:text/html,<script>alert(1)</script>'), '#');
  // Protocolo relativo: parece una ruta interna pero lleva a otro dominio.
  assert.equal(safeHref('//evil.example/phish'), '#');
  assert.equal(safeHref('/\\evil.example'), '#');
});

test('el Markdown de los anuncios no deja pasar HTML, scripts ni imágenes', () => {
  const html = renderMarkdown([
    '# Título',
    '',
    'Texto con **negrita** y <script>alert(1)</script> incrustado.',
    '',
    '<div onclick="alert(1)">bloque HTML</div>',
    '',
    '<img src=x onerror=alert(1)>',
    '',
    '![foto](https://example.org/x.jpg)',
    '',
    '[malo](javascript:alert(1)) [externo](https://example.org) [interno](/equipos) [fuera](//evil.example)',
  ].join('\n'));
  assert.doesNotMatch(html, /<script|onclick|onerror|<img|<div/i);
  assert.doesNotMatch(html, /javascript:|evil\.example/i);
  assert.match(html, /<strong>negrita<\/strong>/);
  assert.match(html, /<a href="https:\/\/example\.org" rel="noopener noreferrer" target="_blank">externo<\/a>/);
  assert.match(html, /<a href="\/equipos">interno<\/a>/);
});
