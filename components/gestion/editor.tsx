'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { recurso, type ClaveRecurso } from '@/lib/gestion/recursos';
import type { Fila } from './campos';
import { Formulario } from './formulario';
import ui from './ui.module.css';

/** Abre la ficha de cualquier tabla y refresca la página al guardar. */
export function useEditor(opciones: Opciones) {
  const router = useRouter();
  const [abierta, setAbierta] = useState<{ clave: ClaveRecurso; fila: Fila | null; fijos?: Record<string, unknown>; titulo?: string; escribir: boolean } | null>(null);
  return {
    abrir: (clave: ClaveRecurso, fila: Fila | null, { fijos, titulo, escribir = true }: { fijos?: Record<string, unknown>; titulo?: string; escribir?: boolean } = {}) => setAbierta({ clave, fila, fijos, titulo, escribir }),
    dialogo: abierta && <Formulario recurso={recurso(abierta.clave)} fila={abierta.fila} fijos={abierta.fijos} titulo={abierta.titulo} opciones={opciones} puedeEscribir={abierta.escribir}
      cerrar={() => setAbierta(null)} guardado={() => { setAbierta(null); router.refresh(); }} />,
  };
}

/** Cambios de un toque (sin abrir la ficha), con su mensaje. `enCurso` es la fila que se está guardando. */
export function useGuardar() {
  const router = useRouter();
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  return {
    enCurso,
    guardar: (tabla: ClaveRecurso, datos: { id: string } & Record<string, unknown>, hecho: string) => {
      setEnCurso(datos.id); setAviso(null);
      iniciar(async () => {
        const r = await guardarRecurso(tabla, datos);
        setEnCurso(null);
        setAviso(r.ok ? { ok: true, texto: hecho } : { ok: false, texto: r.error ?? 'No se ha podido guardar.' });
        if (r.ok) router.refresh();
      });
    },
    aviso: aviso && <p className={aviso.ok ? ui.success : ui.alert} role="status">{aviso.texto}</p>,
  };
}

/** Botón de añadir para las cabeceras. `ir`: adónde se va al guardar (si no, se queda en la página). */
export function BotonAnadir({ clave, texto, opciones, fijos, ir, secundario }: { clave: ClaveRecurso; texto: string; opciones: Opciones; fijos?: Record<string, unknown>; ir?: string; secundario?: boolean }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  return <>
    <button type="button" className={secundario ? ui.btnSec : ui.btn} onClick={() => setAbierto(true)}><Plus size={17} aria-hidden />{texto}</button>
    {abierto && <Formulario recurso={recurso(clave)} fila={null} fijos={fijos} opciones={opciones} puedeEscribir cerrar={() => setAbierto(false)}
      guardado={() => { setAbierto(false); if (ir) router.push(ir); router.refresh(); }} />}
  </>;
}
