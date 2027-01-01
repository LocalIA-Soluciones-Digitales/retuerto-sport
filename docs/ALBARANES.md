# Lector de albaranes

Contabilidad › Movimientos › **Escanear albarán** (administración, presidencia y tesorería, que son quienes apuntan gastos).
Una foto o un PDF de un albarán, factura o ticket rellena el formulario de gasto; nada se guarda hasta que alguien lo
revisa y pulsa «Guardar».

- **Gratis y en el dispositivo**: PaddleOCR (PP-OCRv5 latino, Apache 2.0) con ONNX Runtime en el navegador. El documento
  no se envía ni se guarda. La primera vez descarga unos 27 MB.
- Los PDF con texto no pasan por el OCR: se leen directamente (hasta 3 páginas).
- Lo escrito a mano no se lee bien.

| Fichero | Qué hace |
|---|---|
| `lib/albaranes/documento.ts` | Endereza la foto, abre el PDF |
| `lib/albaranes/lector.ts`, `workers/ocr-albaran.worker.ts` | OCR: texto y posición de cada trozo |
| `lib/albaranes/ocr.ts` | Reglas: proveedor, CIF, fecha, número, IVA, total y líneas |
| `lib/albaranes/apunte.ts` | Categoría del club, memoria de proveedores, aviso de repetido |
| `public/ocr/` | Modelos (el WASM y el worker de pdf.js los copia `scripts/copiar-ocr.mjs`) |

## Qué aprende solo

Los gastos ya guardados de la temporada que se está viendo son su memoria: reconoce al proveedor por el CIF (queda en las notas del apunte) o por
el nombre, y propone el nombre y la categoría que se usaron la última vez. Por eso conviene corregirlos antes de guardar.

## Formatos nuevos

No se reentrena el modelo: se añaden reglas para el formato que falle.

1. Dejar la foto o el PDF en `albaranes/` (ignorada por git: el repositorio es público y llevan datos de terceros).
2. Apuntar lo correcto: proveedor, fecha, número, total e IVA.
3. Ajustar `ocr.ts` y añadir a `tests/albaranes.test.ts` un documento con la misma forma y **datos inventados**.
4. Comprobar que los demás formatos se siguen leyendo igual.
