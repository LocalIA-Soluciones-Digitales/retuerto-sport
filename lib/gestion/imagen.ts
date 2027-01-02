// Fotos de los anuncios y las noticias: se reducen en el navegador antes de subirlas. Al volver a dibujarlas
// también se pierden los datos ocultos de la cámara (dónde y cuándo se hizo la foto).
export const MAX_FOTOS = 6;
export const MAX_BYTES_FOTO = 700 * 1024;
/** Marca de una foto que todavía se está subiendo, dentro de la lista de fotos del formulario. */
export const SUBIENDO = 'subiendo:';
/** Dónde se pueden poner fotos. */
export type TablaFotos = 'avisos' | 'noticias';
export const urlFoto = (tabla: TablaFotos, id: string) => tabla === 'avisos' ? `/api/anuncios/imagen/${id}` : `/gestion/noticias/foto/${id}`;
/** Direcciones de las fotos ya subidas. */
export const urlsFotos = (tabla: TablaFotos, ids: unknown) => (Array.isArray(ids) ? ids as string[] : []).filter(id => !id.startsWith(SUBIENDO)).map(id => urlFoto(tabla, id));

const MEDIDAS = [[1600, .84], [1600, .72], [1280, .72], [1000, .65]] as const;

export async function reducirFoto(archivo: Blob): Promise<Blob> {
  let foto: ImageBitmap;
  try {
    foto = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('no se puede abrir. Prueba con una foto JPG o PNG.');
  }
  try {
    for (const [lado, calidad] of MEDIDAS) {
      const escala = Math.min(1, lado / Math.max(foto.width, foto.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.max(1, Math.round(foto.width * escala));
      lienzo.height = Math.max(1, Math.round(foto.height * escala));
      const c = lienzo.getContext('2d');
      if (!c) break;
      // Los PNG con fondo transparente, sobre blanco.
      c.fillStyle = '#fff';
      c.fillRect(0, 0, lienzo.width, lienzo.height);
      c.drawImage(foto, 0, 0, lienzo.width, lienzo.height);
      const jpg = await new Promise<Blob | null>(r => lienzo.toBlob(r, 'image/jpeg', calidad));
      if (jpg && jpg.size <= MAX_BYTES_FOTO) return jpg;
    }
  } finally {
    foto.close();
  }
  throw new Error('pesa demasiado.');
}
