// Prepara en el navegador el documento (foto o PDF) y lo lee: endereza la foto y la pasa por el
// OCR. Los PDF con texto se leen directamente; los escaneados, página a página con el OCR.
// El documento no sale del dispositivo ni se guarda.
import { abrirHoja, aCajas, lectorListo, type Hoja } from "./lector";
import type { OcrCaja } from "./ocr";
import type { TrozoLeido } from "@/workers/ocr-albaran.worker";

const LADO_OCR = 2000;
// Un albarán no suele tener más; el resto serían condiciones generales.
const MAX_PAGINAS = 3;
const ANCHO_PAGINA = 1600;

export type EstadoLectura = "preparando" | "cargando-lector" | "leyendo";
/** Por dónde va; `parte` (de 0 a 1), solo mientras lee. */
export type AlAvanzar = (e: EstadoLectura, parte?: number) => void;

export interface DocumentoLeido {
  cajas: OcrCaja[];
  // Tamaño del lienzo en el que están las posiciones de las cajas.
  ancho: number;
  alto: number;
  ms: number;
  origen: "foto" | "pdf-texto" | "pdf-escaneado";
}

function lienzo(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// 'from-image' respeta la orientación EXIF del móvil.
async function cargarImagen(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      throw new Error("No se pudo abrir la foto. Prueba con JPG, PNG o PDF.");
    }
  }
}

// Ángulo (en grados) que deja las líneas de texto horizontales: el que hace
// que los bordes de las letras se concentren en menos filas.
function anguloTorcido(fuente: HTMLCanvasElement): number {
  const escala = 600 / Math.max(fuente.width, fuente.height);
  const c = lienzo(fuente.width * escala, fuente.height * escala);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(fuente, 0, 0, c.width, c.height);
  const { data, width: w, height: h } = ctx.getImageData(0, 0, c.width, c.height);
  const gris = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gris[i] = data[i * 4]! * 0.299 + data[i * 4 + 1]! * 0.587 + data[i * 4 + 2]! * 0.114;

  const puntos: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (Math.abs(gris[i + 1]! - gris[i - 1]!) + Math.abs(gris[i + w]! - gris[i - w]!) > 60) puntos.push(x - w / 2, y - h / 2);
    }
  }
  if (puntos.length < 200) return 0;

  const diag = Math.ceil(Math.hypot(w, h));
  let mejor = 0;
  let mejorPuntuacion = -1;
  for (let a = -10; a <= 10; a += 0.5) {
    const rad = (a * Math.PI) / 180;
    const [s, co] = [Math.sin(rad), Math.cos(rad)];
    const filas = new Float32Array(diag * 2);
    for (let k = 0; k < puntos.length; k += 2) filas[Math.round(s * puntos[k]! + co * puntos[k + 1]!) + diag]!++;
    let p = 0;
    for (const f of filas) p += f * f;
    if (p > mejorPuntuacion) {
      mejorPuntuacion = p;
      mejor = a;
    }
  }
  return mejor;
}

function colorFondo(c: HTMLCanvasElement): string {
  const ctx = c.getContext("2d")!;
  const muestras = [
    [0, 0],
    [c.width - 4, 0],
    [0, c.height - 4],
    [c.width - 4, c.height - 4],
  ].map(([x, y]) => ctx.getImageData(x!, y!, 4, 4).data);
  const media = [0, 1, 2].map((k) => Math.round(muestras.reduce((t, d) => t + d[k]!, 0) / muestras.length));
  return `rgb(${media.join(",")})`;
}

// Sin subir el contraste ni ampliar el lienzo al girar: en las pruebas otros
// proyectos las dos cosas hacían que el OCR perdiera números.
function enderezar(original: HTMLCanvasElement): HTMLCanvasElement {
  const giro = anguloTorcido(original);
  if (giro === 0) return original;
  const recto = lienzo(original.width, original.height);
  const ctx = recto.getContext("2d")!;
  ctx.fillStyle = colorFondo(original);
  ctx.fillRect(0, 0, recto.width, recto.height);
  ctx.translate(recto.width / 2, recto.height / 2);
  ctx.rotate((giro * Math.PI) / 180);
  ctx.drawImage(original, -original.width / 2, -original.height / 2);
  return recto;
}

/** Lee una imagen entera. */
async function ocr(canvas: HTMLCanvasElement, avance?: (parte: number) => void): Promise<OcrCaja[]> {
  const hoja = await abrirHoja(canvas);
  try {
    return aCajas(await hoja.leer(undefined, avance));
  } finally {
    hoja.soltar();
  }
}

export const esPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

type PaginaPdf = Awaited<ReturnType<Awaited<ReturnType<typeof import("pdfjs-dist/legacy/build/pdf.mjs").getDocument>["promise"]>["getPage"]>>;
type ItemTexto = Awaited<ReturnType<PaginaPdf["getTextContent"]>>["items"][number];

// getTextContent() recorre un ReadableStream con «for await», que Safari en
// iPhone no admite: se lee a mano.
async function textoDePagina(pagina: PaginaPdf): Promise<ItemTexto[]> {
  const lector = pagina.streamTextContent().getReader();
  const items: ItemTexto[] = [];
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    items.push(...(value as { items: ItemTexto[] }).items);
  }
  return items;
}

async function leerPdf(file: File, estado: AlAvanzar): Promise<DocumentoLeido> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `/ocr/pdf.worker.min.mjs?v=${pdfjs.version}`;
  const carga = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableFontFace: true, useWasm: false });
  const doc = await carga.promise;

  const paginas: HTMLCanvasElement[] = [];
  const cajas: OcrCaja[] = [];
  let desplazamiento = 0;
  try {
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGINAS); n++) {
      const pagina = await doc.getPage(n);
      const escala = ANCHO_PAGINA / pagina.getViewport({ scale: 1 }).width;
      const vista = pagina.getViewport({ scale: escala });
      const c = lienzo(vista.width, vista.height);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      await pagina.render({ canvas: c, canvasContext: ctx, viewport: vista }).promise;
      paginas.push(c);
      for (const item of await textoDePagina(pagina)) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [x, yBase] = vista.convertToViewportPoint(item.transform[4], item.transform[5]);
        const alto = Math.max(Math.hypot(item.transform[2], item.transform[3]), item.height) * escala;
        cajas.push({ text: item.str, x, y: yBase - alto + desplazamiento, width: item.width * escala, height: alto });
      }
      desplazamiento += c.height;
    }
  } finally {
    await carga.destroy();
  }

  const letras = cajas.reduce((t, c) => t + c.text.replace(/\s/g, "").length, 0);
  if (letras >= 30) return { cajas, ancho: ANCHO_PAGINA, alto: paginas.reduce((t, p) => t + p.height, 0), ms: 0, origen: "pdf-texto" };

  // Escaneado: OCR página a página, con la posición desplazada.
  estado(lectorListo() ? "leyendo" : "cargando-lector");
  const leidas: OcrCaja[] = [];
  const t0 = performance.now();
  let dy = 0;
  for (const [k, p] of paginas.entries()) {
    const cajas = await ocr(enderezar(p), (parte) => estado("leyendo", (k + parte) / paginas.length));
    leidas.push(...cajas.map((c) => ({ ...c, y: c.y + dy })));
    dy += p.height;
  }
  const ms = Math.round(performance.now() - t0);
  return { cajas: leidas, ancho: ANCHO_PAGINA, alto: paginas.reduce((t, p) => t + p.height, 0), ms, origen: "pdf-escaneado" };
}

/** La foto girada 90°, 180° o 270° (en el sentido de las agujas del reloj). */
function girar(c: HTMLCanvasElement, grados: 90 | 180 | 270): HTMLCanvasElement {
  const lado = grados !== 180;
  const r = lienzo(lado ? c.height : c.width, lado ? c.width : c.height);
  const ctx = r.getContext("2d")!;
  ctx.translate(r.width / 2, r.height / 2);
  ctx.rotate((grados * Math.PI) / 180);
  ctx.drawImage(c, -c.width / 2, -c.height / 2);
  return r;
}

/** Trozos con pinta de texto de verdad: una foto de lado da muy pocos. */
const legibles = (cajas: { text: string }[]) => cajas.filter((c) => /[a-záéíóúñ]{3,}/i.test(c.text) || /\d[\d.,/]{2,}/.test(c.text)).length;
const LEGIBLES_MIN = 12;

/**
 * Foto de lado: casi todos los trozos de texto son más altos que anchos, y se sabe antes de
 * leer nada. Medido con 24 albaranes: de pie, menos del 5 %; de lado, más del 75 %.
 */
const deLado = ({ trozos }: Hoja) => trozos.length >= 8 && trozos.filter((t) => t.height > t.width).length > trozos.length / 2;

type Giro = 0 | 90 | 180 | 270;
interface Intento {
  giro: Giro;
  lienzo: HTMLCanvasElement;
  hoja: Hoja;
}

/** Cuánto se entiende (de 0 a 1), por doce trozos de tamaño medio: bastan para saber si la hoja está del derecho. */
const MUESTRA = 12;
async function seEntiende(hoja: Hoja): Promise<number> {
  const largos = hoja.trozos.filter((t) => t.width > t.height * 3).sort((a, b) => a.width / a.height - b.width / b.height);
  if (largos.length < 4) return 0;
  const desde = Math.max(0, Math.floor((largos.length - MUESTRA) / 2));
  const muestra = largos.slice(desde, desde + MUESTRA);
  return (await hoja.leer(muestra)).reduce((s, l) => s + l.confianza, 0) / muestra.length;
}
/** Del revés no pasa de 0,22 y del derecho no baja de 0,5 (los mismos 24 albaranes). */
const DEL_DERECHO = 0.35;

/**
 * Lee una foto, esté como esté (de lado o del revés, pasa con los tickets largos). Con
 * unos pocos trozos se sabe si está del derecho y solo entonces se lee entera. Si no hay
 * forma de saberlo, se lee en todas las posiciones y se queda la que más se entiende.
 */
async function leerFoto(original: HTMLCanvasElement, avance: (parte: number) => void): Promise<{ lienzo: HTMLCanvasElement; leidos: TrozoLeido[] }> {
  const abiertas: Hoja[] = [];
  const intentar = async (giro: Giro): Promise<Intento> => {
    const l = enderezar(giro ? girar(original, giro) : original);
    const hoja = await abrirHoja(l);
    abiertas.push(hoja);
    return { giro, lienzo: l, hoja };
  };
  try {
    const recta = await intentar(0);
    const probados: Intento[] = [];
    for (const g of deLado(recta.hoja) ? ([270, 90] as const) : ([0, 180] as const)) {
      const x = g ? await intentar(g) : recta;
      if ((await seEntiende(x.hoja)) >= DEL_DERECHO) return { lienzo: x.lienzo, leidos: await x.hoja.leer(undefined, avance) };
      probados.push(x);
    }
    let mejor: { lienzo: HTMLCanvasElement; leidos: TrozoLeido[] } | null = null;
    for (const g of [0, 180, 90, 270] as const) {
      const x = probados.find((p) => p.giro === g) ?? (g ? await intentar(g) : recta);
      const leidos = await x.hoja.leer(undefined, avance);
      if (!mejor || legibles(leidos) > legibles(mejor.leidos)) mejor = { lienzo: x.lienzo, leidos };
      if (legibles(mejor.leidos) >= LEGIBLES_MIN) break;
    }
    return mejor!;
  } finally {
    for (const h of abiertas) h.soltar();
  }
}

export async function leerDocumento(file: File, estado: AlAvanzar = () => {}): Promise<DocumentoLeido> {
  estado("preparando");
  if (esPdf(file)) return leerPdf(file, estado);
  const img = await cargarImagen(file);
  // Las imágenes pequeñas (capturas, fotos reenviadas por WhatsApp) se amplían:
  // con la letra de menos de ~25 px el detector se salta renglones enteros.
  const e = Math.min(2, LADO_OCR / Math.max(img.width, img.height));
  const original = lienzo(img.width * e, img.height * e);
  original.getContext("2d")!.drawImage(img, 0, 0, original.width, original.height);
  img.close();
  estado(lectorListo() ? "leyendo" : "cargando-lector");
  const t0 = performance.now();
  const { lienzo: recto, leidos } = await leerFoto(original, (parte) => estado("leyendo", parte));
  const ms = Math.round(performance.now() - t0);
  return { cajas: aCajas(leidos), ancho: recto.width, alto: recto.height, ms, origen: "foto" };
}
