'use client';
/* eslint-disable @next/next/no-img-element -- fotos privadas: piden la sesión y no pueden pasar por el optimizador de Next. */

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { subirFotoAnuncio } from '@/lib/gestion/acciones';
import { MAX_FOTOS, reducirFoto, SUBIENDO, urlFoto } from '@/lib/gestion/imagen';
import ui from '../ui.module.css';
import styles from './fotos.module.css';

/** Añadir, ordenar y quitar las fotos de un anuncio. El valor es la lista de ids; la primera es la portada. */
export function CampoFotos({ valor, cambiar, desactivado, etiqueta, ayuda, clase }: {
  valor: string[]; cambiar: (v: string[]) => void; desactivado?: boolean; etiqueta: React.ReactNode; ayuda?: React.ReactNode; clase: string;
}) {
  const entrada = useRef<HTMLInputElement>(null), lista = useRef(valor);
  const [errores, setErrores] = useState<string[]>([]);
  const [encima, setEncima] = useState(false);
  // Se suben de una en una mientras se sigue rellenando: la lista buena es siempre la última.
  const poner = (f: (l: string[]) => string[]) => { lista.current = f(lista.current); cambiar(lista.current); };
  const mover = (i: number, a: number) => poner(l => { const n = [...l]; n.splice(a, 0, ...n.splice(i, 1)); return n; });
  const quitar = (id: string) => poner(l => l.filter(x => x !== id));

  const anadir = async (archivos: File[]) => {
    const fotos = archivos.filter(a => a.type.startsWith('image/') || /\.(heic|heif)$/i.test(a.name));
    const caben = fotos.slice(0, MAX_FOTOS - lista.current.length);
    const fallos = [
      ...(fotos.length < archivos.length ? ['Solo se pueden añadir fotos o imágenes.'] : []),
      ...(caben.length < fotos.length ? [`Caben ${MAX_FOTOS} fotos como mucho: el resto no se ha añadido.`] : []),
    ];
    setErrores(fallos);
    const cola = caben.map(archivo => ({ archivo, marca: SUBIENDO + Math.random().toString(36).slice(2) }));
    if (cola.length) poner(l => [...l, ...cola.map(c => c.marca)]);
    for (const { archivo, marca } of cola) {
      if (!lista.current.includes(marca)) continue; // La han quitado antes de subirse.
      try {
        const datos = new FormData();
        datos.set('foto', await reducirFoto(archivo), 'foto.jpg');
        const r = await subirFotoAnuncio(datos);
        if (!r.ok || !r.data) throw new Error(r.error ?? 'no se ha podido subir.');
        const id = r.data;
        poner(l => l.map(x => x === marca ? id : x));
      } catch (e) {
        quitar(marca);
        const motivo = e instanceof TypeError ? 'no se ha podido subir. Comprueba la conexión.' : (e as Error).message;
        setErrores(prev => [...prev, `${archivo.name}: ${motivo}`]);
      }
    }
  };

  const libres = MAX_FOTOS - valor.length;
  return <fieldset className={`${clase} ${styles.campo}`} onPaste={e => { const f = [...e.clipboardData.files]; if (f.length && !desactivado) { e.preventDefault(); void anadir(f); } }}>
    <legend>{etiqueta}</legend>
    {valor.length > 0 && <ol className={styles.fotos}>{valor.map((id, i) => {
      const subiendo = id.startsWith(SUBIENDO);
      return <li key={id}>
        {subiendo ? <span className={styles.subiendo} role="status"><LoaderCircle size={22} aria-hidden />Subiendo…</span> : <img src={urlFoto(id)} alt={`Foto ${i + 1}`} />}
        {i === 0 && valor.length > 1 && <b>Portada</b>}
        {!desactivado && <div>
          <button type="button" disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Poner antes la foto ${i + 1}`}><ChevronLeft size={18} aria-hidden /></button>
          <button type="button" onClick={() => quitar(id)} aria-label={`Quitar la foto ${i + 1}`}><X size={18} aria-hidden /></button>
          <button type="button" disabled={i === valor.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Poner después la foto ${i + 1}`}><ChevronRight size={18} aria-hidden /></button>
        </div>}
      </li>;
    })}</ol>}
    {!desactivado && libres > 0 && <button type="button" className={styles.soltar} data-encima={encima || undefined} onClick={() => entrada.current?.click()}
      onDragOver={e => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
      onDrop={e => { e.preventDefault(); setEncima(false); void anadir([...e.dataTransfer.files]); }}>
      <ImagePlus size={22} aria-hidden /><span><strong>{valor.length ? 'Añadir más fotos' : 'Añadir fotos o un cartel'}</strong><small>{valor.length ? `Puedes poner ${libres} más` : `Hasta ${MAX_FOTOS}. Elígelas o arrástralas aquí`}</small></span>
    </button>}
    <input ref={entrada} type="file" accept="image/*" multiple hidden aria-label="Elegir fotos" onChange={e => { const f = [...e.target.files ?? []]; e.target.value = ''; void anadir(f); }} />
    {errores.length > 0 && <div className={ui.alert} role="alert">{errores.map((t, i) => <div key={i}>{t}</div>)}</div>}
    {ayuda}
  </fieldset>;
}

/** Las fotos de un anuncio: una sola, entera; varias, la portada y las demás debajo. Al pulsar se ven en grande. */
export function Fotos({ ids, titulo, fija }: { ids: readonly string[] | undefined; titulo: string; /** Solo para mirar (vista previa). */ fija?: boolean }) {
  const visor = useRef<HTMLDialogElement>(null);
  const [vista, setVista] = useState<number | null>(null);
  const fotos = (ids ?? []).filter(id => !id.startsWith(SUBIENDO));
  if (!fotos.length) return null;
  const abrir = (i: number) => { setVista(i); visor.current?.showModal(); };
  const pasar = (n: number) => setVista(v => ((v ?? 0) + n + fotos.length) % fotos.length);
  const foto = (id: string, i: number, resto = 0) => {
    const dentro = <><img src={urlFoto(id)} alt={fotos.length > 1 ? `${titulo}, foto ${i + 1} de ${fotos.length}` : titulo} loading={fija ? undefined : 'lazy'} />{resto > 0 && <b>+{resto}</b>}</>;
    return fija ? <span key={id}>{dentro}</span> : <button key={id} type="button" onClick={() => abrir(i)} aria-label={`Ver en grande: ${titulo}, foto ${i + 1}`}>{dentro}</button>;
  };
  return <div className={styles.galeria} data-varias={fotos.length > 1 ? fotos.length : undefined}>
    {foto(fotos[0]!, 0)}
    {fotos.length > 1 && <div className={styles.tira}>{fotos.slice(1, 4).map((id, i) => foto(id, i + 1, i === 2 ? fotos.length - 4 : 0))}</div>}
    {!fija && <dialog ref={visor} className={styles.visor} aria-label={titulo} onClose={() => setVista(null)} onClick={e => { if (e.target === e.currentTarget) visor.current?.close(); }}
      onKeyDown={e => { if (fotos.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) pasar(e.key === 'ArrowRight' ? 1 : -1); }}>
      {vista !== null && fotos[vista] && <>
        <img src={urlFoto(fotos[vista])} alt={`${titulo}, foto ${vista + 1} de ${fotos.length}`} />
        <button type="button" className={styles.cerrar} onClick={() => visor.current?.close()} aria-label="Cerrar"><X size={24} aria-hidden /></button>
        {fotos.length > 1 && <p><button type="button" onClick={() => pasar(-1)} aria-label="Foto anterior"><ChevronLeft size={24} aria-hidden /></button><span aria-live="polite">{vista + 1} de {fotos.length}</span><button type="button" onClick={() => pasar(1)} aria-label="Foto siguiente"><ChevronRight size={24} aria-hidden /></button></p>}
      </>}
    </dialog>}
  </div>;
}
