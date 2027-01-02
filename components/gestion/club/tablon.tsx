'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Megaphone, Pencil, Pin, PinOff, Trash2, Users } from 'lucide-react';
import { borrarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { fechaCorta } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import k from '../kit.module.css';
import { Buscador, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import ui from '../ui.module.css';
import { Fotos } from '@/components/galeria';
import { urlsFotos } from '@/lib/gestion/imagen';
import styles from './tablon.module.css';

const DESTINO: Record<string, string> = { familias: 'Todas las familias', equipo: 'Equipo', staff: 'Solo staff' };
type Filtro = 'todos' | 'familias' | 'equipo' | 'staff' | 'ocultos';

/** Todo lo publicado como un tablero: lo fijado arriba y, debajo, lo demás. */
export function Tablon({ avisos, opciones, puedeEscribir, hoy }: { avisos: Fila[]; opciones: Opciones; puedeEscribir: boolean; hoy: string }) {
  const router = useRouter(), editor = useEditor(opciones), g = useGuardar();
  const nombreEquipo = Object.fromEntries((opciones.equipos ?? []).map(e => [e.id, e.label]));
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [borrando, setBorrando] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [pendiente, empezar] = useTransition();
  const q = normal(buscar.trim());

  const oculto = (a: Fila) => !a.publicado || (!!a.caduca && String(a.caduca) < hoy);
  const cumple = (a: Fila, f: Filtro) => f === 'ocultos' ? oculto(a) : !oculto(a) && (f === 'todos' || a.destino === f);
  const base = useMemo(() => avisos.filter(a => !q || normal(`${a.titulo} ${a.cuerpo ?? ''}`).includes(q)).sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))), [avisos, q]);
  const lista = base.filter(a => cumple(a, filtro)), fijados = lista.filter(a => a.fijado), resto = lista.filter(a => !a.fijado);
  const borrar = (a: Fila) => empezar(async () => {
    const r = await borrarRecurso('avisos', String(a.id));
    setError(r.ok ? '' : r.error ?? 'No se ha podido borrar.');
    setBorrando(null);
    router.refresh();
  });

  const nota = (a: Fila) => <li key={String(a.id)} className={styles.nota} data-destino={String(a.destino)} data-fijado={a.fijado ? '' : undefined} data-oculto={oculto(a) || undefined}>
    <div className={styles.notaCab}>
      <span className={styles.destino}>{a.destino === 'equipo' ? <><Users size={12} aria-hidden />{nombreEquipo[String(a.equipo_id)] ?? 'Equipo'}</> : DESTINO[String(a.destino)]}</span>
      {a.fijado ? <Pin size={15} aria-label="Fijado" className={styles.chincheta} /> : null}
    </div>
    <h3>{String(a.titulo)}</h3>
    <Fotos urls={urlsFotos('avisos', a.imagenes)} titulo={String(a.titulo)} />
    {a.cuerpo ? <p className={styles.texto}>{String(a.cuerpo)}</p> : null}
    <div className={styles.pie}>
      <span>{a.created_at ? fechaCorta(String(a.created_at)) : ''}{a.caduca ? ` · hasta ${fechaCorta(String(a.caduca))}` : ''}{!a.publicado ? ' · sin publicar' : ''}</span>
      {puedeEscribir && <span className={styles.acciones}>
        {borrando === a.id ? <>
          <button type="button" className={`${ui.btnDanger} ${ui.small}`} onClick={() => borrar(a)} disabled={pendiente}>Borrar</button>
          <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setBorrando(null)}>No</button>
        </> : <>
          <button type="button" title={a.fijado ? 'Desfijar' : 'Fijar arriba'} aria-label={a.fijado ? 'Desfijar' : 'Fijar arriba'} onClick={() => g.guardar('avisos', { id: String(a.id), fijado: !a.fijado }, a.fijado ? 'Anuncio desfijado.' : 'Anuncio fijado arriba.')}>{a.fijado ? <PinOff size={16} /> : <Pin size={16} />}</button>
          <button type="button" title={a.publicado ? 'Ocultar' : 'Publicar'} aria-label={a.publicado ? 'Ocultar' : 'Publicar'} onClick={() => g.guardar('avisos', { id: String(a.id), publicado: !a.publicado }, a.publicado ? 'Anuncio oculto: ya no se ve en «Mi club».' : 'Anuncio publicado.')}>{a.publicado ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          <button type="button" title="Editar" aria-label="Editar" onClick={() => editor.abrir('avisos', a)}><Pencil size={16} /></button>
          <button type="button" title="Borrar" aria-label="Borrar" onClick={() => setBorrando(String(a.id))}><Trash2 size={16} /></button>
        </>}
      </span>}
    </div>
  </li>;

  return <div className={styles.tablon}>
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Buscar en los anuncios…" etiqueta="Buscar anuncios" />
      <Segmento etiqueta="Para quién" valor={filtro} cambiar={setFiltro} opciones={([['todos', 'Publicados'], ['familias', 'Familias'], ['equipo', 'Equipos'], ['staff', 'Staff'], ['ocultos', 'Caducados u ocultos']] as [Filtro, string][])
        .map(([valor, texto]) => ({ valor, texto, n: base.filter(a => cumple(a, valor)).length }))} />
    </div>
    {error && <p className={ui.alert} role="alert">{error}</p>}
    {g.aviso}
    {!lista.length && <div className={k.vacio}><Megaphone size={34} aria-hidden /><strong>{avisos.length ? 'Nada por aquí' : 'El tablón está vacío'}</strong><p>{avisos.length ? 'Ningún anuncio coincide con lo que buscas.' : 'Publica un cambio de horario, una convocatoria o un recordatorio.'}</p></div>}
    {fijados.length > 0 && <section className={ui.section}><h2 className={k.grupoTitulo}>Fijados<small>Salen siempre los primeros</small></h2><ul className={styles.tablero}>{fijados.map(nota)}</ul></section>}
    {resto.length > 0 && <section className={ui.section}>{fijados.length > 0 && <h2 className={k.grupoTitulo}>Los demás</h2>}<ul className={styles.tablero}>{resto.map(nota)}</ul></section>}
    {editor.dialogo}
  </div>;
}
