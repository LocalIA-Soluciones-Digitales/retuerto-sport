import sharp from 'sharp';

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
 * Recorta un escudo: vuelve transparente el fondo blanco o transparente que toca
 * los bordes (relleno por inundación, para no borrar el blanco del interior),
 * ajusta al contenido y lo centra en un lienzo cuadrado transparente.
 */
export async function cropCrest(input: Buffer, size = CREST_SIZE): Promise<Buffer> {
  let source = sharp(input);
  if (isSvg(input)) {
    input = padSvg(input);
    const { width = 300, height = 300 } = await sharp(input).metadata();
    source = sharp(input, { density: Math.min(2400, Math.round(72 * 1024 / Math.max(width, height))) });
  }
  const { data, info } = await source.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const px = (x: number, y: number) => (y * width + x) * 4;
  const isBackground = (i: number) => data[i + 3] < 24 || (data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232);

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
