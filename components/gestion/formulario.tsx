'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import { borrarRecurso, guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import type { Campo, Recurso } from '@/lib/gestion/recursos';
import { aBorrador, CampoInput, deBorrador, seVe, type Borrador, type Fila } from './campos';
import { presentacionDe } from './presentacion';
import { PREVIAS } from './previas';
import ui from './ui.module.css';
import { Bloque, Ventana } from './ventana';

/** Ficha para crear, editar o borrar una fila: campos en bloques y, donde ayuda, cómo va a quedar. */
export function Formulario({ recurso: r, fila, fijos = {}, titulo: tituloNuevo, opciones, puedeEscribir, cerrar, guardado }: {
  recurso: Recurso; fila: Fila | null; fijos?: Record<string, unknown>; /** Título al crear. */ titulo?: string; opciones: Opciones; puedeEscribir: boolean;
  cerrar: () => void; guardado: (fila: Fila | null, borrada?: string) => void;
}) {
  const [b, setB] = useState<Borrador>(() => aBorrador(r, fila, fijos));
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [pendiente, empezar] = useTransition();
  const creando = !fila;
  const p = presentacionDe(r.tabla), Previa = PREVIAS[r.tabla];

  const guardar = () => {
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

  return <Ventana titulo={titulo} nota={creando ? p.nota ?? r.descripcion : undefined} Icono={p.Icono} color={p.color} cerrar={cerrar} enviar={guardar} enfocar={creando} error={error}
    lado={Previa && <Previa b={b} opciones={opciones} />} tituloLado="Así quedará"
    izquierda={puedeEscribir && !creando && !r.sinBorrar ? confirmar
      ? <span className={ui.actions}><button type="button" className={ui.btnDanger} onClick={borrar} disabled={pendiente}>Sí, borrar</button><button type="button" className={ui.btnGhost} onClick={() => setConfirmar(false)}>No</button></span>
      : <button type="button" className={ui.btnDanger} onClick={() => setConfirmar(true)}><Trash2 size={16} aria-hidden />Borrar</button> : undefined}
    acciones={<><button type="button" className={ui.btnSec} onClick={cerrar}>{puedeEscribir ? 'Cancelar' : 'Cerrar'}</button>
      {puedeEscribir && <button className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : creando ? p.boton ?? 'Guardar' : 'Guardar'}</button>}</>}>
    {confirmar && r.alBorrar && <p className={ui.alert} role="alert"><b>Borrar no se puede deshacer.</b> {r.alBorrar}</p>}
    {bloques.filter(([, l]) => l.length).map(([t, l]) => <Bloque key={t} titulo={t}>
      <div className={ui.form}>{l.map(c => <CampoInput key={c.clave} c={c} valor={b[c.clave]!} ops={opciones}
        desactivado={!puedeEscribir || c.soloLectura || (c.soloAlCrear && !creando)} cambiar={v => setB(prev => ({ ...prev, [c.clave]: v }))} />)}</div>
    </Bloque>)}
  </Ventana>;
}
