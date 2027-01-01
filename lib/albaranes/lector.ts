// El lector de documentos: varios workers a la vez (workers/ocr-albaran.worker.ts).
// El primero busca dónde hay texto y entre todos leen los trozos: cada uno coge los
// siguientes en cuanto acaba los suyos. Con tres tarda casi la mitad que con uno.
import type { OcrCaja } from "./ocr";
import type { OcrPeticion, OcrRespuesta, Trozo, TrozoLeido } from "@/workers/ocr-albaran.worker";

type SinId<T> = T extends unknown ? Omit<T, "id"> : never;
interface Lector {
  pedir: (m: SinId<OcrPeticion>, transferir?: Transferable[]) => Promise<OcrRespuesta>;
  /** Con el motor y los modelos ya cargados. */
  listo: boolean;
}

let lectores: Lector[] = [];
let siguienteId = 1;
let siguienteHoja = 1;

function abrir(): Lector {
  const w = new Worker(new URL("../../workers/ocr-albaran.worker.ts", import.meta.url), { type: "module" });
  const pendientes = new Map<number, { bien: (r: OcrRespuesta) => void; mal: (e: Error) => void }>();
  w.addEventListener("message", (e: MessageEvent<OcrRespuesta>) => {
    const p = pendientes.get(e.data.id);
    pendientes.delete(e.data.id);
    if (e.data.error) p?.mal(new Error(e.data.error));
    else p?.bien(e.data);
  });
  const lector: Lector = {
    listo: false,
    pedir: (m, transferir = []) =>
      new Promise((bien, mal) => {
        const id = siguienteId++;
        pendientes.set(id, { bien, mal });
        w.postMessage({ ...m, id }, transferir);
      }),
  };
  w.addEventListener("error", (ev) => {
    // Se ha caído (normalmente, por memoria): fuera, y la próxima foto abre otro.
    lectores = lectores.filter((l) => l !== lector);
    w.terminate();
    for (const p of pendientes.values()) p.mal(new Error(ev.message || "El lector de documentos falló"));
    pendientes.clear();
  });
  return lector;
}

/** Cuántos a la vez: con más de tres no se gana, y en un equipo modesto la pantalla iría a tirones. */
function cuantos(): number {
  const nucleos = navigator.hardwareConcurrency || 2;
  const memoria = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  if (nucleos < 4 || memoria <= 2) return 1;
  return nucleos < 6 ? 2 : 3;
}

const preparar = async (l: Lector, detectar: boolean) => {
  if (!l.listo) await l.pedir({ tipo: "preparar", detectar });
  l.listo = true;
};

/**
 * Descarga y arranca el lector (la primera vez, unos 27 MB; luego sale de la caché). Se
 * llama al entrar en la pantalla, para que al hacer la foto ya esté. Los ayudantes
 * van después del primero, cuando los ficheros ya están descargados.
 */
export async function prepararLector(): Promise<void> {
  if (!lectores.length) lectores = [abrir()];
  await preparar(lectores[0]!, true);
  while (lectores.length < cuantos()) lectores.push(abrir());
  // Si un ayudante no arranca, se lee con los demás.
  for (const l of lectores.slice(1)) void preparar(l, false).catch(() => {});
}

export const lectorListo = () => !!lectores[0]?.listo;

/** Lo que cuesta leer un trozo: lo ancho que queda al ponerlo a la altura del modelo (los muy altos se tumban). */
const coste = (t: Trozo) => Math.max(t.width / t.height, t.height / t.width >= 1.5 ? t.height / t.width : 0);

/** De arriba abajo y de izquierda a derecha, como los da la librería. */
const enOrden = (leidos: TrozoLeido[]) =>
  [...leidos].sort((a, b) => a.i - b.i).sort((a, b) => (Math.abs(a.y - b.y) < (a.height + b.height) / 4 ? a.x - b.x : a.y - b.y));

export interface Hoja {
  trozos: Trozo[];
  /** Lee esos trozos (por defecto, todos los que falten); lo ya leído no se repite. */
  leer: (trozos?: Trozo[], avance?: (parte: number) => void) => Promise<TrozoLeido[]>;
  soltar: () => void;
}

const POR_TANDA = 3;

/** Busca el texto de una imagen. Hay que llamar a `soltar` al acabar con ella. */
export async function abrirHoja(canvas: HTMLCanvasElement): Promise<Hoja> {
  await prepararLector();
  const hoja = siguienteHoja++;
  const primero = lectores[0]!;
  const conImagen = new Map<Lector, Promise<unknown>>();
  const darImagen = (l: Lector) => {
    let p = conImagen.get(l);
    if (!p) {
      p = createImageBitmap(canvas).then((imagen) => l.pedir({ tipo: "imagen", hoja, imagen }, [imagen]));
      conImagen.set(l, p);
    }
    return p;
  };
  await darImagen(primero);
  const { trozos = [] } = await primero.pedir({ tipo: "detectar", hoja });
  const hechos = new Map<number, TrozoLeido | null>();

  const leer: Hoja["leer"] = async (pedidos = trozos, avance) => {
    // Los más largos primero: así acaban todos a la vez.
    const cola = pedidos.filter((t) => !hechos.has(t.i)).sort((a, b) => coste(b) - coste(a));
    const total = cola.reduce((s, t) => s + coste(t), 0);
    let hecho = 0;
    const trabajar = async (l: Lector) => {
      await darImagen(l);
      for (;;) {
        const tanda = cola.splice(0, POR_TANDA);
        if (!tanda.length) return;
        try {
          const { leidos = [] } = await l.pedir({ tipo: "leer", hoja, trozos: tanda });
          for (const t of tanda) hechos.set(t.i, null);
          for (const t of leidos) hechos.set(t.i, t);
        } catch (e) {
          cola.unshift(...tanda); // que los lea otro
          throw e;
        }
        hecho += tanda.reduce((s, t) => s + coste(t), 0);
        avance?.(total ? hecho / total : 1);
      }
    };
    const ayudantes = lectores.filter((l) => l !== primero && l.listo);
    await Promise.all([trabajar(primero), ...ayudantes.map((l) => trabajar(l).catch(() => {}))]);
    // Lo que dejó a medias un ayudante que falló al final.
    if (cola.length) await trabajar(primero);
    return enOrden(pedidos.flatMap((t) => hechos.get(t.i) ?? []));
  };

  return {
    trozos,
    leer,
    soltar: () => {
      for (const [l, p] of conImagen) void p.then(() => l.pedir({ tipo: "soltar", hoja })).catch(() => {});
    },
  };
}

export const aCajas = (leidos: TrozoLeido[]): OcrCaja[] => leidos.map(({ text, x, y, width, height }) => ({ text, x, y, width, height }));
