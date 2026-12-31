import sharp, { type Sharp } from 'sharp';

/** Lado del lienzo cuadrado en el que se guardan los escudos (el mayor se pinta a 72 px: 216 px en pantallas 3x). */
export const CREST_SIZE = 256;

/** Los SVG se rasterizan a unos 1024 px antes de recortarlos, para no perder nitidez. */
const isSvg = (input: Buffer) => /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<(svg|!DOCTYPE svg)/i.test(input.subarray(0, 2048).toString('utf8'));

/**
 * Muchos SVG traen un viewBox ajustado al trazado, sin contar el grosor del contorno,
 * y al rasterizarlos se pierde el borde (p. ej. la punta del mástil del Portugalete).
 * Se amplía un 4 % por cada lado; el margen transparente sobrante se recorta después.
 */
function padSvg(input: Buffer): Buffer {
  const text = input.toString('utf8');
  const tag = text.match(/<svg\b[^>]*>/i);
  const box = tag?.[0].match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (!tag || !box) return input;
  const [x, y, w, h] = box[1].trim().split(/[\s,]+/).map(Number);
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return input;
  const pad = Math.max(w, h) * 0.04;
  const W = w + 2 * pad, H = h + 2 * pad;
  const newTag = tag[0]
    .replace(box[0], `viewBox="${x - pad} ${y - pad} ${W} ${H}"`)
    .replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '')
    .replace(/^<svg/i, `<svg width="${W}" height="${H}"`);
  return Buffer.from(text.replace(tag[0], newTag), 'utf8');
}

/**
 * Quita el halo blanco del borde: los píxeles que tocan el fondo son mezcla de blanco y
 * del color del escudo, así que se sustituyen por ese color con la transparencia que toca.
 */
function cleanEdge(data: Buffer, width: number, height: number) {
  const REACH = 3;
  const original = Buffer.from(data);
  const whiteness = (n: number) => Math.min(original[n * 4], original[n * 4 + 1], original[n * 4 + 2]);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const n = y * width + x;
      if (!original[n * 4 + 3]) continue;
      let edge = false, darkest = n;
      for (let dy = -REACH; dy <= REACH; dy++) {
        for (let dx = -REACH; dx <= REACH; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const m = ny * width + nx;
          if (!original[m * 4 + 3]) { if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) edge = true; }
          else if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2 && whiteness(m) < whiteness(darkest)) darkest = m;
        }
      }
      if (!edge || whiteness(n) < 90 || whiteness(n) - whiteness(darkest) < 40) continue;
      const alpha = (255 - whiteness(n)) / (255 - whiteness(darkest));
      for (let c = 0; c < 3; c++) data[n * 4 + c] = original[darkest * 4 + c];
      data[n * 4 + 3] = Math.round(255 * alpha);
    }
  }
}

/** Escudo sobre una placa blanca de esquinas redondeadas, para los que solo se leen sobre blanco. */
async function onWhitePlate(source: Sharp, size: number): Promise<Buffer> {
  const margin = Math.round(size * 0.05), inner = size - 2 * margin;
  const flat = await source.flatten({ background: '#fff' }).png().toBuffer();
  const crest = await sharp(flat).trim({ background: '#fff', threshold: 24 })
    .resize(inner, inner, { fit: 'contain', background: '#fff', kernel: 'lanczos3' }).png().toBuffer();
  const plate = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.1}" fill="#fff"/></svg>`);
  return sharp(plate).composite([{ input: crest, left: margin, top: margin }])
    .webp({ quality: 88, alphaQuality: 90, effort: 6 }).toBuffer();
}

/** Borra las motas sueltas que deja la compresión JPEG alrededor del escudo. */
function removeSpecks(data: Buffer, width: number, height: number) {
  const seen = new Uint8Array(width * height);
  const groups: { pixels: number[]; strong: number }[] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !data[start * 4 + 3]) continue;
    const pixels = [start];
    let strong = 0;
    seen[start] = 1;
    for (let k = 0; k < pixels.length; k++) {
      const n = pixels[k], x = n % width, y = (n - x) / width;
      if (data[n * 4 + 3] > 150 && Math.min(data[n * 4], data[n * 4 + 1], data[n * 4 + 2]) < 150) strong += 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, m = ny * width + nx;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[m] || !data[m * 4 + 3]) continue;
          seen[m] = 1;
          pixels.push(m);
        }
      }
    }
    groups.push({ pixels, strong });
  }
  const largest = Math.max(0, ...groups.map(group => group.pixels.length));
  for (const { pixels, strong } of groups) {
    // Las letras sueltas alrededor del escudo son oscuras y se conservan.
    if (pixels.length < largest * 0.01 && strong < Math.max(4, pixels.length * 0.25)) for (const n of pixels) data[n * 4 + 3] = 0;
  }
}

/**
 * Recorta un escudo: vuelve transparente el fondo blanco o transparente que toca
 * los bordes (relleno por inundación, para no borrar el blanco del interior),
 * ajusta al contenido y lo centra en un lienzo cuadrado transparente.
 */
export async function cropCrest(input: Buffer, size = CREST_SIZE, { plate = false } = {}): Promise<Buffer> {
  let source = sharp(input);
  if (isSvg(input)) {
    input = padSvg(input);
    const { width = 300, height = 300 } = await sharp(input).metadata();
    source = sharp(input, { density: Math.min(2400, Math.round(72 * 1024 / Math.max(width, height))) });
  }
  if (plate) return onWhitePlate(source, size);
  const { data, info } = await source.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const px = (x: number, y: number) => (y * width + x) * 4;
  // Si el original ya trae el fondo transparente, su blanco es del propio escudo: no se toca.
  const corners = [px(0, 0), px(width - 1, 0), px(0, height - 1), px(width - 1, height - 1)];
  const hasAlpha = corners.filter(i => data[i + 3] < 24).length >= 3;
  const isBackground = (i: number) => data[i + 3] < 24 || (!hasAlpha && data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232);

  // Relleno por inundación desde todos los bordes.
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const n = y * width + x;
    if (seen[n] || !isBackground(n * 4)) return;
    seen[n] = 1;
    stack.push(n);
  };
  for (let x = 0; x < width; x++) { push(x, 0); push(x, height - 1); }
  for (let y = 0; y < height; y++) { push(0, y); push(width - 1, y); }
  while (stack.length) {
    const n = stack.pop()!;
    data[n * 4 + 3] = 0;
    const x = n % width, y = (n - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }

  if (!hasAlpha) {
    cleanEdge(data, width, height);
    removeSpecks(data, width, height);
  }

  // Caja del contenido visible.
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[px(x, y) + 3] > 24) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < left || bottom < top) throw new Error('Escudo vacío');

  return sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 90, effort: 6 })
    .toBuffer();
}
