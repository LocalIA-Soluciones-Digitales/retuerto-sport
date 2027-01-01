'use client';

import { useRef, useState } from 'react';
import { LoaderCircle, ScanLine } from 'lucide-react';
import { aApunte, CLUB, memoriaProveedores, type Borrador } from '@/lib/albaranes/apunte';
import { leerGasto } from '@/lib/albaranes/ocr';
import ui from '../ui.module.css';
import type { Apunte } from './apuntes';
import type { CategoriaFila } from './movimientos';

/** Foto o PDF de un albarán, factura o ticket → apunte relleno para revisar. Se lee en el propio dispositivo. */
export function EscanearAlbaran({ apuntes, categorias, leido, fallo }: {
  apuntes: Apunte[]; categorias: CategoriaFila[]; leido: (b: Borrador) => void; fallo: (mensaje: string) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState('');

  const leer = async (file: File) => {
    fallo('');
    setEstado('Preparando…');
    try {
      // El lector pesa: solo se carga al usarlo.
      const { leerDocumento } = await import('@/lib/albaranes/documento');
      const doc = await leerDocumento(file, (e, parte) => setEstado(e === 'preparando' ? 'Preparando…'
        : e === 'cargando-lector' ? 'Descargando el lector…' : `Leyendo… ${Math.round((parte ?? 0) * 100)} %`));
      const b = aApunte(leerGasto(doc.cajas, { memoria: memoriaProveedores(apuntes), propios: CLUB }), apuntes, categorias);
      if (b) leido(b);
      else fallo('No se ha entendido el documento. Prueba con una foto más de cerca y con luz, o añade el apunte a mano.');
    } catch (e) {
      console.error('[lector de albaranes]', e);
      fallo('No se ha podido leer el documento. Comprueba la conexión y que sea una foto o un PDF.');
    } finally {
      setEstado('');
    }
  };

  return <>
    <input ref={entrada} type="file" accept="image/*,application/pdf" hidden aria-label="Foto o PDF del albarán"
      onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void leer(f); }} />
    <button type="button" className={ui.btnSec} disabled={!!estado} onClick={() => entrada.current?.click()} title="Foto o PDF de un albarán, factura o ticket">
      {estado ? <LoaderCircle size={16} aria-hidden /> : <ScanLine size={16} aria-hidden />} <span aria-live="polite">{estado || 'Escanear albarán'}</span></button>
  </>;
}
