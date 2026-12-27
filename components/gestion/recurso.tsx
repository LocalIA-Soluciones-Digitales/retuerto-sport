'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { borrarRecurso, guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import type { Recurso } from '@/lib/gestion/recursos';
import { aBorrador, CampoInput, deBorrador, textoValor, type Borrador, type Fila } from './campos';
import ui from './ui.module.css';

interface Props {
  recurso: Recurso;
  filas: Fila[];
  opciones: Opciones;
  puedeEscribir: boolean;
  /** Valores fijos para las filas nuevas (p. ej. la familia de la ficha). */
  fijos?: Record<string, unknown>;
  /** Columnas a mostrar (por defecto las del recurso). */
  columnas?: string[];
  titulo?: string;
  vacio?: string;
  error?: string | null;
}

const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Editor genérico: lista con buscador + formulario lateral para crear, editar y borrar. */
export function EditorRecurso({ recurso: r, filas: iniciales, opciones, puedeEscribir, fijos = {}, columnas, titulo, vacio, error }: Props) {
  const router = useRouter();
  const [filas, setFilas] = useState(iniciales);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<string | null>(null);
  const [editando, setEditando] = useState<Fila | 'nuevo' | null>(null);
  // Si el servidor manda filas nuevas (router.refresh), se sustituyen las locales.
  const [previas, setPrevias] = useState(iniciales);
  if (previas !== iniciales) { setPrevias(iniciales); setFilas(iniciales); }

  const cols = (columnas ?? r.columnas).map(k => r.campos.find(c => c.clave === k)!).filter(Boolean);
  const campoEstado = r.estado ? r.campos.find(c => c.clave === r.estado!.campo) : undefined;

  const visibles = useMemo(() => {
    const q = normal(busqueda.trim());
    return filas.filter(f => (!estado || String(f[r.estado!.campo]) === estado)
      && (!q || [...r.buscar, ...cols.filter(c => c.tipo === 'ref').map(c => c.clave)]
        .some(k => normal(r.campos.find(c => c.clave === k)?.tipo === 'ref' ? textoValor(r.campos.find(c => c.clave === k)!, f[k], opciones) : String(f[k] ?? '')).includes(q))));
  }, [filas, busqueda, estado, r, cols, opciones]);

  const conteo = useMemo(() => {
    const m = new Map<string, number>();
    if (r.estado) for (const f of filas) m.set(String(f[r.estado.campo]), (m.get(String(f[r.estado.campo])) ?? 0) + 1);
    return m;
  }, [filas, r.estado]);

  return <section className={ui.section}>
    <div className={ui.toolbar}>
      {titulo && <h2 className={ui.sectionTitle} style={{ marginRight: 'auto' }}>{titulo} <small>{filas.length}</small></h2>}
      {(r.buscar.length > 0 || filas.length > 8) && <label className={ui.search}>
        <Search size={16} aria-hidden />
        <input className={ui.input} type="search" placeholder="Buscar…" value={busqueda} onChange={e => setBusqueda(e.target.value)} aria-label={`Buscar en ${r.plural.toLowerCase()}`} />
      </label>}
      {campoEstado && conteo.size > 1 && <div className={ui.chips} role="group" aria-label="Filtrar por estado">
        <button type="button" className={ui.chip} aria-pressed={estado === null} onClick={() => setEstado(null)}>Todos</button>
        {(campoEstado.opciones ?? []).filter(([v]) => conteo.has(v)).map(([v, l]) =>
          <button type="button" key={v} className={ui.chip} aria-pressed={estado === v} onClick={() => setEstado(estado === v ? null : v)}>{l} · {conteo.get(v)}</button>)}
      </div>}
      {puedeEscribir && !r.sinCrear && <button className={ui.btn} onClick={() => setEditando('nuevo')} style={{ marginLeft: titulo ? undefined : 'auto' }}>
        <Plus size={17} aria-hidden />Añadir {r.singular}
      </button>}
    </div>

    {error ? <p className={ui.alert} role="alert">{error}</p> : visibles.length === 0 ? <p className={ui.empty}>{filas.length ? 'Nada coincide con la búsqueda.' : vacio ?? `Todavía no hay ${r.plural.toLowerCase()}.`}</p> :
      <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr>{cols.map(c => <th key={c.clave} className={c.tipo === 'dinero' || c.tipo === 'numero' ? ui.num : undefined} scope="col">{c.etiqueta.replace(/ \(€\)$/, '')}</th>)}</tr></thead>
        <tbody>{visibles.map(f => <tr key={String(f.id)} data-click="" tabIndex={0} onClick={() => setEditando(f)}
          onKeyDown={e => { if (e.key === 'Enter') setEditando(f); }}>
          {cols.map((c, i) => {
            const v = f[c.clave];
            const texto = textoValor(c, v, opciones);
            const tono = r.estado?.campo === c.clave ? r.estado.tonos[String(v)] : undefined;
            return <td key={c.clave} data-label={c.etiqueta.replace(/ \(€\)$/, '')} className={c.tipo === 'dinero' || c.tipo === 'numero' ? ui.num : i === 0 ? ui.strong : c.tipo === 'textarea' ? ui.ancho : undefined}>
              {tono ? <span className={`${ui.badge} ${ui[tono]}`}>{texto}</span>
                : c.tipo === 'si_no' ? <span className={`${ui.badge} ${v ? ui.ok : ui.neutro}`}>{texto}</span>
                : c.tipo === 'color' ? <span className={ui.dot} style={{ background: String(v) }} />
                : texto}
            </td>;
          })}
        </tr>)}</tbody>
      </table></div>}

    {editando && <Formulario recurso={r} fila={editando === 'nuevo' ? null : editando} fijos={fijos} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)}
      guardado={(fila, borrada) => {
        setFilas(prev => borrada ? prev.filter(x => x.id !== borrada) : prev.some(x => x.id === fila?.id) ? prev.map(x => x.id === fila!.id ? fila! : x) : [fila!, ...prev]);
        setEditando(null);
        router.refresh();
      }} />}
  </section>;
}

export function Formulario({ recurso: r, fila, fijos = {}, opciones, puedeEscribir, cerrar, guardado }: {
  recurso: Recurso; fila: Fila | null; fijos?: Record<string, unknown>; opciones: Opciones; puedeEscribir: boolean;
  cerrar: () => void; guardado: (fila: Fila | null, borrada?: string) => void;
}) {
  const [b, setB] = useState<Borrador>(() => aBorrador(r, fila, fijos));
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [pendiente, empezar] = useTransition();
  const creando = !fila;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cerrar]);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const { datos, error: invalido } = deBorrador(r, b, creando);
    if (invalido) return setError(invalido);
    empezar(async () => {
      const res = await guardarRecurso<Fila>(r.tabla, fila ? { ...datos, id: fila.id } : { ...fijos, ...datos });
      if (!res.ok) return setError(res.error ?? 'No se ha podido guardar.');
      guardado(res.data ?? null);
    });
  };
  const borrar = () => empezar(async () => {
    const res = await borrarRecurso(r.tabla, String(fila!.id));
    if (!res.ok) { setConfirmar(false); return setError(res.error ?? 'No se ha podido borrar.'); }
    guardado(null, String(fila!.id));
  });

  const titulo = creando ? `Añadir ${r.singular}` : puedeEscribir ? `Editar ${r.singular}` : r.singular[0]!.toUpperCase() + r.singular.slice(1);
  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={guardar}>
      <div className={ui.drawerHead}><h2>{titulo}</h2><button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button></div>
      <div className={ui.drawerBody}>
        {r.descripcion && creando && <p className={ui.help} style={{ margin: 0 }}>{r.descripcion}</p>}
        <div className={ui.form}>
          {r.campos.filter(c => !(c.soloLectura && creando)).map(c => <CampoInput key={c.clave} c={c} valor={b[c.clave]!} ops={opciones}
            desactivado={!puedeEscribir || c.soloLectura || (c.soloAlCrear && !creando)} cambiar={v => setB(prev => ({ ...prev, [c.clave]: v }))} />)}
        </div>
        {error && <p className={ui.alert} role="alert">{error}</p>}
      </div>
      <div className={ui.drawerFoot}>
        {puedeEscribir && !creando && !r.sinBorrar ? confirmar
          ? <span className={ui.actions}><button type="button" className={ui.btnDanger} onClick={borrar} disabled={pendiente}>Sí, borrar</button><button type="button" className={ui.btnGhost} onClick={() => setConfirmar(false)}>No</button></span>
          : <button type="button" className={ui.btnDanger} onClick={() => setConfirmar(true)}><Trash2 size={16} aria-hidden />Borrar</button> : <span />}
        <span className={ui.actions}>
          <button type="button" className={ui.btnSec} onClick={cerrar}>{puedeEscribir ? 'Cancelar' : 'Cerrar'}</button>
          {puedeEscribir && <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar'}</button>}
        </span>
      </div>
    </form>
  </div>;
}
