'use client';
/* eslint-disable @next/next/no-img-element -- las de borradores piden la sesión y no pueden pasar por el optimizador de Next. */

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Eye, EyeOff, Newspaper, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { borrarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { fecha } from '@/lib/gestion/formato';
import { urlsFotos } from '@/lib/gestion/imagen';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import k from '../kit.module.css';
import { Buscador, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import ui from '../ui.module.css';
import styles from './noticias.module.css';

type Estado = 'publicada' | 'programada' | 'borrador';

/** Las noticias de la web: editar, destacar, esconder o borrar. */
export function Noticias({ noticias, opciones, puedeEscribir, hoy }: { noticias: Fila[]; opciones: Opciones; puedeEscribir: boolean; hoy: string }) {
  const router = useRouter(), editor = useEditor(opciones), g = useGuardar();
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState<'todas' | Estado>('todas');
  const [borrando, setBorrando] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const q = normal(buscar.trim());
  const estado = (n: Fila): Estado => !n.publicada ? 'borrador' : String(n.fecha) > hoy ? 'programada' : 'publicada';
  const base = noticias.filter(n => !q || normal(`${n.titulo} ${n.resumen} ${n.cuerpo}`).includes(q));
  const lista = base.filter(n => filtro === 'todas' || estado(n) === filtro);
  const borrar = (n: Fila) => empezar(async () => {
    const r = await borrarRecurso('noticias', String(n.id));
    setError(r.ok ? '' : r.error ?? 'No se ha podido borrar.');
    setBorrando(null);
    router.refresh();
  });

  return <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'minmax(0, 1fr)' }}>
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Buscar en las noticias…" etiqueta="Buscar noticias" />
      <Segmento etiqueta="Estado" valor={filtro} cambiar={setFiltro} opciones={([['todas', 'Todas'], ['publicada', 'En la web'], ['programada', 'Programadas'], ['borrador', 'Borradores']] as ['todas' | Estado, string][])
        .map(([valor, texto]) => ({ valor, texto, n: base.filter(n => valor === 'todas' || estado(n) === valor).length }))} />
    </div>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    {g.aviso}
    {!lista.length && <div className={k.vacio}><Newspaper size={34} aria-hidden /><strong>{noticias.length ? 'Nada por aquí' : 'Todavía no hay noticias'}</strong><p>{noticias.length ? 'Ninguna noticia coincide con lo que buscas.' : 'Escribe la primera y saldrá en la portada de la web.'}</p></div>}
    {lista.length > 0 && <ul className={styles.lista}>{lista.map(n => {
      const id = String(n.id), e = estado(n), titulo = String(n.titulo), foto = urlsFotos('noticias', n.fotos)[0] ?? (n.foto_web ? String(n.foto_web) : null);
      return <li key={id} className={styles.noticia} data-estado={e}>
        <button type="button" className={styles.foto} disabled={!puedeEscribir} onClick={() => editor.abrir('noticias', n)} aria-label={`Editar ${titulo}`}>{foto ? <img src={foto} alt="" loading="lazy" /> : <Newspaper size={38} aria-hidden />}</button>
        <div className={styles.dentro}>
          <div className={styles.cab}><b>{String(n.categoria)}</b><span>{fecha(String(n.fecha))}</span>
            {e !== 'publicada' && <span className={`${ui.badge} ${e === 'borrador' ? ui.aviso : ui.info}`}>{e === 'borrador' ? 'Borrador' : 'Programada'}</span>}
            {n.destacada ? <Pin size={15} aria-label="Destacada" /> : null}</div>
          <h3>{titulo}</h3>
          {n.resumen ? <p>{String(n.resumen)}</p> : null}
          <div className={styles.acciones}>{borrando === id ? <>
            <button type="button" className={`${ui.btnDanger} ${ui.small}`} onClick={() => borrar(n)} disabled={pendiente}>Borrar de la web</button>
            <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setBorrando(null)}>No</button>
          </> : <>
            {puedeEscribir && <>
              <button type="button" title="Editar" aria-label={`Editar ${titulo}`} onClick={() => editor.abrir('noticias', n)}><Pencil size={17} /></button>
              <button type="button" title={n.destacada ? 'Dejar de destacar' : 'Destacar'} aria-label={n.destacada ? 'Dejar de destacar' : 'Destacar'} disabled={g.enCurso === id} onClick={() => g.guardar('noticias', { id, destacada: !n.destacada }, n.destacada ? 'Ya no está destacada.' : 'Destacada: sale la primera en la web.')}>{n.destacada ? <PinOff size={17} /> : <Pin size={17} />}</button>
              <button type="button" title={n.publicada ? 'Quitar de la web' : 'Publicar'} aria-label={n.publicada ? 'Quitar de la web' : 'Publicar'} disabled={g.enCurso === id} onClick={() => g.guardar('noticias', { id, publicada: !n.publicada }, n.publicada ? 'Guardada como borrador: ya no se ve en la web.' : 'Noticia publicada en la web.')}>{n.publicada ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              <button type="button" title="Borrar" aria-label={`Borrar ${titulo}`} onClick={() => setBorrando(id)}><Trash2 size={17} /></button>
            </>}
            {e === 'publicada' && <a href={`/anuncios/${n.slug}`} target="_blank" rel="noopener" title="Ver en la web" aria-label={`Ver en la web: ${titulo}`}><ExternalLink size={17} /></a>}
          </>}</div>
        </div>
      </li>;
    })}</ul>}
    {editor.dialogo}
  </div>;
}
