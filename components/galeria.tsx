'use client';
/* eslint-disable @next/next/no-img-element -- fotos ya reducidas; las privadas piden la sesión y no pueden pasar por el optimizador. */

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import styles from './galeria.module.css';

/** Fotos de un anuncio o una noticia: una sola, entera; varias, la portada y las demás debajo. Al pulsar se ven en grande. */
export function Fotos({ urls: fotos, titulo, fija }: { urls: readonly string[]; titulo: string; /** Solo para mirar (vista previa). */ fija?: boolean }) {
  const visor = useRef<HTMLDialogElement>(null);
  const [vista, setVista] = useState<number | null>(null);
  if (!fotos.length) return null;
  const abrir = (i: number) => { setVista(i); visor.current?.showModal(); };
  const pasar = (n: number) => setVista(v => ((v ?? 0) + n + fotos.length) % fotos.length);
  const foto = (src: string, i: number, resto = 0) => {
    const dentro = <><img src={src} alt={fotos.length > 1 ? `${titulo}, foto ${i + 1} de ${fotos.length}` : titulo} loading={fija ? undefined : 'lazy'} />{resto > 0 && <b>+{resto}</b>}</>;
    return fija ? <span key={src}>{dentro}</span> : <button key={src} type="button" onClick={() => abrir(i)} aria-label={`Ver en grande: ${titulo}, foto ${i + 1}`}>{dentro}</button>;
  };
  return <div className={styles.galeria} data-varias={fotos.length > 1 ? fotos.length : undefined}>
    {foto(fotos[0]!, 0)}
    {fotos.length > 1 && <div className={styles.tira}>{fotos.slice(1, 4).map((src, i) => foto(src, i + 1, i === 2 ? fotos.length - 4 : 0))}</div>}
    {!fija && <dialog ref={visor} className={styles.visor} aria-label={titulo} onClose={() => setVista(null)} onClick={e => { if (e.target === e.currentTarget) visor.current?.close(); }}
      onKeyDown={e => { if (fotos.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) pasar(e.key === 'ArrowRight' ? 1 : -1); }}>
      {vista !== null && fotos[vista] && <>
        <img src={fotos[vista]} alt={`${titulo}, foto ${vista + 1} de ${fotos.length}`} />
        <button type="button" className={styles.cerrar} onClick={() => visor.current?.close()} aria-label="Cerrar"><X size={24} aria-hidden /></button>
        {fotos.length > 1 && <p><button type="button" onClick={() => pasar(-1)} aria-label="Foto anterior"><ChevronLeft size={24} aria-hidden /></button><span aria-live="polite">{vista + 1} de {fotos.length}</span><button type="button" onClick={() => pasar(1)} aria-label="Foto siguiente"><ChevronRight size={24} aria-hidden /></button></p>}
      </>}
    </dialog>}
  </div>;
}
