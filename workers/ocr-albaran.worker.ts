// Lee el texto de un albarán, factura o ticket con PaddleOCR (modelo "latin":
// tildes, ñ y €) dentro de un Web Worker, para que la tablet o el móvil no se
// congelen. Todo ocurre en el propio dispositivo: la foto no se manda a ningún
// servicio de OCR. Modelos y motor se sirven desde /ocr/ (public/ocr; el WASM
// y el worker de pdf.js los copia scripts/copiar-ocr.mjs).
//
// Son dos pasos: «detectar» dónde hay texto y «leer» cada trozo. Leer es lo que más
// tarda, y por eso lib/albaranes/lector.ts abre varios de estos y les reparte los trozos.
import * as ort from "onnxruntime-web";
import type { DetectionService, RecognitionService } from "ppu-paddle-ocr/web";

export interface Trozo {
  /** Su puesto en lo detectado, para devolverlo en el mismo orden. */
  i: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export type TrozoLeido = Trozo & { text: string; confianza: number };

export type OcrPeticion = { id: number } & (
  | { tipo: "preparar"; detectar: boolean }
  | { tipo: "imagen"; hoja: number; imagen: ImageBitmap }
  | { tipo: "detectar"; hoja: number }
  | { tipo: "leer"; hoja: number; trozos: Trozo[] }
  | { tipo: "soltar"; hoja: number }
);
export type OcrRespuesta = { id: number; trozos?: Trozo[]; leidos?: TrozoLeido[]; error?: string };

// Los ficheros de /ocr/ se guardan un año en el navegador: si se cambia un modelo, se sube
// este número. El motor lleva su propia versión.
const MODELOS = "1";
ort.env.wasm.wasmPaths = { wasm: `/ocr/ort-wasm-simd-threaded.wasm?v=${ort.env.versions.web ?? ort.env.versions.common}` };
// Sin aislamiento entre orígenes el navegador solo permite un hilo.
ort.env.wasm.numThreads = 1;

// Versión del lector: cambiarla da al worker otro nombre de fichero, y así los
// navegadores no reutilizan una copia guardada con cabeceras viejas (la CSP del
// worker viaja con su respuesta, que se guarda en caché como «immutable»).
const VERSION_LECTOR = "2027-01-01";

const sesion = (modelo: string) => ort.InferenceSession.create(`/ocr/${modelo}?v=${MODELOS}`, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });

/** Lo guarda una vez cargado; si falla (sin cobertura), el siguiente intento vuelve a descargar. */
function unaVez<T>(cargar: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () =>
    (p ??= cargar().catch((e) => {
      p = null;
      throw e;
    }));
}

const detector = unaVez(async (): Promise<DetectionService> => {
  const [{ DetectionService }, s] = await Promise.all([import("ppu-paddle-ocr/web"), sesion("PP-OCRv5_mobile_det_infer.onnx")]);
  return new DetectionService(s);
});

const reconocedor = unaVez(async (): Promise<{ r: RecognitionService; letras: string[] }> => {
  const [{ RecognitionService }, s, letras] = await Promise.all([
    import("ppu-paddle-ocr/web"),
    sesion("latin_PP-OCRv5_mobile_rec_infer.onnx"),
    fetch(`/ocr/ppocrv5_latin_dict.txt?v=${MODELOS}`).then((r) => {
      if (!r.ok) throw new Error("No se pudo descargar el lector");
      return r.text();
    }),
  ]);
  // De uno en uno: en lotes, los trozos cortos se rellenan hasta el ancho del más largo y ese
  // hueco también se calcula (un 15 % más lento con un solo hilo).
  return { r: new RecognitionService(s, { recBatchSize: 1 }), letras: letras.split(/\r?\n/) };
});

// Los trozos se recortan de la hoja a 2000 px como mucho (lo que hace la propia librería).
const LADO_LECTURA = 2000;
const hojas = new Map<number, { hoja: OffscreenCanvas; lectura: OffscreenCanvas; escala: number }>();

function pintar(img: ImageBitmap | OffscreenCanvas, w: number, h: number) {
  const c = new OffscreenCanvas(w, h);
  // Sin «willReadFrequently»: con él, el navegador reduce la hoja de otra forma para detectar y
  // se medía algún dato peor leído.
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return c;
}

async function atender(m: OcrPeticion): Promise<Omit<OcrRespuesta, "id">> {
  switch (m.tipo) {
    case "preparar":
      await Promise.all([reconocedor(), m.detectar ? detector() : null]);
      return {};
    case "imagen": {
      const { width: w, height: h } = m.imagen;
      const hoja = pintar(m.imagen, w, h);
      m.imagen.close();
      const escala = Math.min(1, LADO_LECTURA / Math.max(w, h));
      hojas.set(m.hoja, { hoja, escala, lectura: escala === 1 ? hoja : pintar(hoja, Math.round(w * escala), Math.round(h * escala)) });
      return {};
    }
    case "soltar":
      hojas.delete(m.hoja);
      return {};
    case "detectar": {
      const cajas = await (await detector()).run(hojas.get(m.hoja)!.hoja);
      return { trozos: cajas.filter((c) => c.width > 0 && c.height > 0).map((c, i) => ({ i, x: c.x, y: c.y, width: c.width, height: c.height })) };
    }
    case "leer": {
      const { r, letras } = await reconocedor();
      const { lectura, escala: e } = hojas.get(m.hoja)!;
      const medida = (n: number) => Math.max(1, Math.round(n * e));
      // Cada trozo por separado: las filas las agrupa lib/albaranes/ocr.ts con
      // la posición de cada uno, que aguanta mejor una foto algo torcida.
      const recortes = e === 1 ? m.trozos : m.trozos.map((t) => ({ i: t.i, x: Math.round(t.x * e), y: Math.round(t.y * e), width: medida(t.width), height: medida(t.height) }));
      const leidos = await r.run(lectura, recortes, letras, "per-box");
      const porPuesto = new Map(m.trozos.map((t) => [t.i, t]));
      return { leidos: leidos.map((l) => ({ ...porPuesto.get((l.box as Trozo).i)!, text: l.text, confianza: l.confidence })) };
    }
  }
}

const responder = (r: OcrRespuesta) => (self as unknown as { postMessage: (m: OcrRespuesta) => void }).postMessage(r);

// De una en una y en orden: el motor no admite dos cálculos a la vez.
let cola: Promise<void> = Promise.resolve();
self.addEventListener("message", (e: MessageEvent<OcrPeticion>) => {
  const m = e.data;
  cola = cola.then(async () => {
    try {
      responder({ id: m.id, ...(await atender(m)) });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.error(`[lector ${VERSION_LECTOR}]`, error);
      responder({ id: m.id, error });
    }
  });
});
