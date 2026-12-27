'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { Eye, EyeOff, Megaphone, Pencil, Pin, PinOff, Send, Trash2, Users } from 'lucide-react';
import { borrarRecurso, guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { fechaCorta } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import type { Fila } from '../campos';
import { Formulario } from '../recurso';
import ui from '../ui.module.css';
import styles from './tablon.module.css';

const DESTINO: Record<string, string> = { familias: 'Todas las familias', equipo: 'Equipo', staff: 'Solo staff' };
type Filtro = 'todos' | 'familias' | 'equipo' | 'staff' | 'ocultos';

/** Tablón de anuncios: publicar en un momento y ver todo lo publicado como un tablero. */
export function Tablon({ avisos, opciones, puedeEscribir, hoy }: { avisos: Fila[]; opciones: Opciones; puedeEscribir: boolean; hoy: string }) {
  const router = useRouter();
  const equipos = opciones.equipos ?? [];
  const nombreEquipo = Object.fromEntries(equipos.map(e => [e.id, e.label]));
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [destino, setDestino] = useState('familias');
  const [equipo, setEquipo] = useState('');
  const [fijado, setFijado] = useState(false);
  const [caduca, setCaduca] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [editando, setEditando] = useState<Fila | null>(null);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();

  const oculto = (a: Fila) => !a.publicado || (!!a.caduca && String(a.caduca) < hoy);
  const lista = useMemo(() => [...avisos]
    .filter(a => filtro === 'ocultos' ? oculto(a) : !oculto(a) && (filtro === 'todos' || a.destino === filtro))
    .sort((a, b) => Number(!!b.fijado) - Number(!!a.fijado) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [avisos, filtro, hoy]);
  const cuenta = (f: Filtro) => avisos.filter(a => f === 'ocultos' ? oculto(a) : !oculto(a) && (f === 'todos' || a.destino === f)).length;

  const publicar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setOk('');
    if (!titulo.trim()) return setError('Pon un título al anuncio.');
    if (destino === 'equipo' && !equipo) return setError('Elige el equipo.');
    empezar(async () => {
      const r = await guardarRecurso('avisos', { titulo: titulo.trim(), cuerpo: cuerpo.trim(), destino, equipo_id: destino === 'equipo' ? equipo : null, fijado, publicado: true, caduca: caduca || null });
      if (!r.ok) return setError(r.error ?? 'No se ha podido publicar.');
      setTitulo(''); setCuerpo(''); setFijado(false); setCaduca('');
      setOk(destino === 'staff' ? 'Publicado para el staff.' : destino === 'equipo' ? `Publicado para ${nombreEquipo[equipo] ?? 'el equipo'}: lo ven en «Mi club».` : 'Publicado: las familias ya lo ven en «Mi club».');
      router.refresh();
    });
  };
  const cambiar = (a: Fila, datos: Record<string, unknown>) => empezar(async () => {
    const r = await guardarRecurso('avisos', { id: a.id, ...datos });
    if (!r.ok) setError(r.error ?? 'No se ha podido guardar.');
    router.refresh();
  });
  const borrar = (a: Fila) => empezar(async () => {
    const r = await borrarRecurso('avisos', String(a.id));
    if (!r.ok) setError(r.error ?? 'No se ha podido borrar.');
    setBorrando(null);
    router.refresh();
  });

  return <div className={styles.tablon}>
    {puedeEscribir && <form className={styles.nuevo} onSubmit={publicar}>
      <div className={styles.nuevoCab}><Megaphone size={17} aria-hidden /><strong>Nuevo anuncio</strong></div>
      <input className={`${ui.input} ${styles.titulo}`} placeholder="Título del anuncio" value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={140} aria-label="Título" />
      <textarea className={ui.textarea} placeholder="Escribe el anuncio: horarios, convocatorias, cambios, recordatorios…" value={cuerpo} onChange={e => setCuerpo(e.target.value)} rows={3} aria-label="Texto" />
      <div className={styles.opciones}>
        <div className={ui.chips} role="radiogroup" aria-label="Para quién">
          {Object.entries(DESTINO).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={destino === v} className={ui.chip} data-on={destino === v || undefined} onClick={() => setDestino(v)}>{l}</button>)}
        </div>
        {destino === 'equipo' && <select className={ui.select} style={{ width: 'auto' }} value={equipo} onChange={e => setEquipo(e.target.value)} aria-label="Equipo">
          <option value="">Elige equipo…</option>{equipos.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select>}
        <label className={ui.check}><input type="checkbox" checked={fijado} onChange={e => setFijado(e.target.checked)} />Fijar arriba</label>
        <label className={styles.caduca}>Visible hasta <input className={ui.input} type="date" value={caduca} min={hoy} onChange={e => setCaduca(e.target.value)} /></label>
        <button className={ui.btn} disabled={pendiente} style={{ marginLeft: 'auto' }}><Send size={16} aria-hidden />{pendiente ? 'Publicando…' : 'Publicar'}</button>
      </div>
      {error && <p className={ui.alert} role="alert">{error}</p>}
      {ok && <p className={ui.success} role="status">{ok}</p>}
    </form>}

    <div className={ui.chips} role="group" aria-label="Filtrar anuncios">
      {([['todos', 'Todos'], ['familias', 'Familias'], ['equipo', 'Equipos'], ['staff', 'Staff'], ['ocultos', 'Caducados u ocultos']] as [Filtro, string][]).map(([v, l]) =>
        <button key={v} type="button" className={ui.chip} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{l} · {cuenta(v)}</button>)}
    </div>

    {lista.length === 0 ? <p className={ui.empty}>{filtro === 'ocultos' ? 'No hay anuncios caducados ni ocultos.' : 'Todavía no hay anuncios publicados.'}</p>
      : <ul className={styles.tablero}>{lista.map(a => <li key={String(a.id)} className={styles.nota} data-destino={String(a.destino)} data-fijado={a.fijado ? '' : undefined} data-oculto={oculto(a) || undefined}>
        <div className={styles.notaCab}>
          <span className={styles.destino}>{a.destino === 'equipo' ? <><Users size={12} aria-hidden />{nombreEquipo[String(a.equipo_id)] ?? 'Equipo'}</> : DESTINO[String(a.destino)]}</span>
          {a.fijado ? <Pin size={14} aria-label="Fijado" className={styles.chincheta} /> : null}
        </div>
        <h3>{String(a.titulo)}</h3>
        {a.cuerpo ? <p className={styles.texto}>{String(a.cuerpo)}</p> : null}
        <div className={styles.pie}>
          <span>{a.created_at ? fechaCorta(String(a.created_at).slice(0, 10)) : ''}{a.caduca ? ` · hasta ${fechaCorta(String(a.caduca))}` : ''}{!a.publicado ? ' · oculto' : ''}</span>
          {puedeEscribir && <span className={styles.acciones}>
            {borrando === a.id ? <>
              <button type="button" className={`${ui.btnDanger} ${ui.small}`} onClick={() => borrar(a)} disabled={pendiente}>Borrar</button>
              <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => setBorrando(null)}>No</button>
            </> : <>
              <button type="button" title={a.fijado ? 'Desfijar' : 'Fijar arriba'} aria-label={a.fijado ? 'Desfijar' : 'Fijar arriba'} onClick={() => cambiar(a, { fijado: !a.fijado })}>{a.fijado ? <PinOff size={15} /> : <Pin size={15} />}</button>
              <button type="button" title={a.publicado ? 'Ocultar' : 'Publicar'} aria-label={a.publicado ? 'Ocultar' : 'Publicar'} onClick={() => cambiar(a, { publicado: !a.publicado })}>{a.publicado ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <button type="button" title="Editar" aria-label="Editar" onClick={() => setEditando(a)}><Pencil size={15} /></button>
              <button type="button" title="Borrar" aria-label="Borrar" onClick={() => setBorrando(String(a.id))}><Trash2 size={15} /></button>
            </>}
          </span>}
        </div>
      </li>)}</ul>}

    {editando && <Formulario recurso={RECURSOS.avisos} fila={editando} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)} guardado={() => { setEditando(null); router.refresh(); }} />}
  </div>;
}
