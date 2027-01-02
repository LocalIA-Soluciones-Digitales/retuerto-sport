# Lector de albaranes

Contabilidad › Movimientos › **Escanear albaranes** (administración, presidencia y tesorería, que son quienes apuntan gastos).
Una o varias fotos o PDF de albaranes, facturas o tickets rellenan los gastos; nada se guarda hasta que alguien lo revisa y
pulsa «Guardar». Si solo hay un documento se abre su ficha; si hay varios, una lista para revisarlos.

- **Gratis y en el dispositivo**: PaddleOCR (PP-OCRv5 latino, Apache 2.0) con ONNX Runtime en el navegador. El documento
  no se envía ni se guarda. La primera vez descarga unos 27 MB.
- Los PDF con texto no pasan por el OCR: se leen directamente (hasta 40 páginas).
- Lo escrito a mano no se lee bien.

| Fichero | Qué hace |
|---|---|
| `lib/albaranes/documento.ts` | Endereza la foto, abre el PDF |
| `lib/albaranes/lector.ts`, `workers/ocr-albaran.worker.ts` | OCR: texto y posición de cada trozo |
| `lib/albaranes/ocr.ts` | Reglas: proveedor, CIF, fecha, número, IVA, total y líneas |
| `lib/albaranes/agrupar.ts` | Qué hojas son del mismo documento, cuáles de otro y cuáles están repetidas |
| `lib/albaranes/apunte.ts` | Categoría del club, memoria de proveedores, aviso de repetido |
| `public/ocr/` | Modelos (el WASM y el worker de pdf.js los copia `scripts/copiar-ocr.mjs`) |

## Varios a la vez

Cada foto y cada página de PDF se lee por separado y luego se reparten en documentos:

- **Mismo número y proveedor**: hojas del mismo documento, aunque vengan desordenadas. Si además coincide el total, es la
  misma foto repetida y no se cuenta.
- **Página 2 de 3**, o página de un PDF sin cabecera propia (condiciones generales, más líneas): sigue a la anterior.
- **Otro número**: otro documento, también dentro del mismo PDF.
- **Dos albaranes en una foto**: se parte por la franja sin texto, solo si cada trozo tiene su número, fecha y total.

Si se equivoca, en la lista se corrige con «Unir al anterior» y «Separar». «Guardar los completos» guarda de una vez los que no
tienen ningún aviso.

## Qué aprende solo

Los gastos ya guardados de la temporada que se está viendo son su memoria: reconoce al proveedor por el CIF (queda en las notas del apunte) o por
el nombre, y propone el nombre y la categoría que se usaron la última vez. Por eso conviene corregirlos antes de guardar.

## Formatos nuevos

No se reentrena el modelo: se añaden reglas para el formato que falle.

1. Dejar la foto o el PDF en `albaranes/` (ignorada por git: el repositorio es público y llevan datos de terceros).
2. Apuntar lo correcto: proveedor, fecha, número, total e IVA.
3. Ajustar `ocr.ts` y añadir a `tests/albaranes.test.ts` un documento con la misma forma y **datos inventados**.
4. Comprobar que los demás formatos se siguen leyendo igual.
