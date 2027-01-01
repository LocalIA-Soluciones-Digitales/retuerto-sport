'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Trash2, X } from 'lucide-react';
import { borrarRecurso, guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import type { Campo, Recurso } from '@/lib/gestion/recursos';
import { aBorrador, CampoInput, deBorrador, seVe, type Borrador, type Fila } from './campos';
import { conColor } from './color';
import fm from './formulario.module.css';
import { presentacionDe } from './presentacion';
import { PREVIAS } from './previas';
import ui from './ui.module.css';

/** Ficha para crear, editar o borrar una fila: campos en bloques y, donde ayuda, cómo va a quedar. */
export function Formulario({ recurso: r, fila, fijos = {}, titulo: tituloNuevo, opciones, puedeEscribir, cerrar, guardado }: {
  recurso: Recurso; fila: Fila | null; fijos?: Record<string, unknown>; /** Título al crear. */ titulo?: string; opciones: Opciones; puedeEscribir: boolean;
  cerrar: () => void; guardado: (fila: Fila | null, borrada?: string) => void;
}) {
  const [b, setB] = useState<Borrador>(() => aBorrador(r, fila, fijos));
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [pendiente, empezar] = useTransition();
  const ficha = useRef<HTMLFormElement>(null);
  const creando = !fila;
  const p = presentacionDe(r.tabla), Previa = PREVIAS[r.tabla];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cerrar]);
  // Al abrir, el foco entra en la ficha; al cerrar, vuelve al botón que la abrió.
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const ancho = window.matchMedia('(min-width: 760px)').matches;
    const primero = creando && ancho ? ficha.current?.querySelector<HTMLElement>('input[type=text]:not(:disabled):not([role=combobox])') : null;
    (primero ?? ficha.current)?.focus({ preventScroll: true });
    return () => antes?.focus?.({ preventScroll: true });
  }, [creando]);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const { datos, error: invalido } = deBorrador(r, b, creando);
    if (invalido) return setError(invalido);
    setError('');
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

  const visibles = r.campos.filter(c => !(c.soloLectura && creando) && seVe(c, b));
  const dichos = new Set(p.bloques.flatMap(([, k]) => k));
  const bloques: [string, Campo[]][] = [
    ...p.bloques.map(([t, claves]): [string, Campo[]] => [t, claves.map(k => visibles.find(c => c.clave === k)).filter(c => !!c)]),
    [p.bloques.length ? 'Más opciones' : 'Datos', visibles.filter(c => !dichos.has(c.clave))],
  ];
  const titulo = creando ? tituloNuevo ?? `Añadir ${r.singular}` : puedeEscribir ? `Editar ${r.singular}` : r.singular[0]!.toUpperCase() + r.singular.slice(1);

  return <div className={fm.fondo} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form ref={ficha} tabIndex={-1} className={fm.ficha} data-previa={Previa ? '' : undefined} style={conColor(p.color)} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={guardar}>
      <header className={fm.cab}>
        <span className={fm.icono}><p.Icono size={22} aria-hidden /></span>
        <div><h2>{titulo}</h2>{creando && (p.nota ?? r.descripcion) && <p>{p.nota ?? r.descripcion}</p>}</div>
        <button type="button" className={fm.cerrar} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button>
      </header>
      <div className={fm.cuerpo}>
        {Previa && <aside className={fm.previa} aria-label="Así quedará"><span className={fm.previaTitulo}>Así quedará</span><Previa b={b} opciones={opciones} /></aside>}
        <div className={fm.bloques}>
          {bloques.filter(([, l]) => l.length).map(([t, l]) => <section key={t} className={fm.bloque}>
            <h3>{t}</h3>
            <div className={ui.form}>{l.map(c => <CampoInput key={c.clave} c={c} valor={b[c.clave]!} ops={opciones}
              desactivado={!puedeEscribir || c.soloLectura || (c.soloAlCrear && !creando)} cambiar={v => setB(prev => ({ ...prev, [c.clave]: v }))} />)}</div>
          </section>)}
        </div>
      </div>
      <footer className={fm.pie}>
        {error && <p className={ui.alert} role="alert">{error}</p>}
        {puedeEscribir && !creando && !r.sinBorrar ? confirmar
          ? <span className={ui.actions}><button type="button" className={ui.btnDanger} onClick={borrar} disabled={pendiente}>Sí, borrar</button><button type="button" className={ui.btnGhost} onClick={() => setConfirmar(false)}>No</button></span>
          : <button type="button" className={ui.btnDanger} onClick={() => setConfirmar(true)}><Trash2 size={16} aria-hidden />Borrar</button> : <span />}
        <span className={ui.actions}>
          <button type="button" className={ui.btnSec} onClick={cerrar}>{puedeEscribir ? 'Cancelar' : 'Cerrar'}</button>
          {puedeEscribir && <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : creando ? p.boton ?? 'Guardar' : 'Guardar'}</button>}
        </span>
      </footer>
    </form>
  </div>;
}
