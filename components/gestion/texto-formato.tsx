'use client';

import { useRef } from 'react';
import { Bold, Heading2, Link2, List, Quote } from 'lucide-react';
import fm from './formulario.module.css';
import ui from './ui.module.css';

const LINEA = [['Subtítulo', '## ', Heading2], ['Lista', '- ', List], ['Frase destacada', '> ', Quote]] as const;

/** Texto largo con botones de formato: ponen las marcas por quien escribe, sin tener que conocerlas. */
export function TextoFormato({ id, clase, etiqueta, ayuda, valor, cambiar, desactivado, max }: {
  id: string; clase: string; etiqueta: React.ReactNode; ayuda?: React.ReactNode; valor: string; cambiar: (v: string) => void; desactivado?: boolean; max?: number;
}) {
  const caja = useRef<HTMLTextAreaElement>(null);
  const poner = (desde: number, hasta: number, texto: string, sel: [number, number]) => {
    cambiar(valor.slice(0, desde) + texto + valor.slice(hasta));
    requestAnimationFrame(() => { caja.current?.focus(); caja.current?.setSelectionRange(sel[0], sel[1]); });
  };
  const rodear = (antes: string, despues: string, ejemplo: string) => {
    const { selectionStart: a, selectionEnd: z } = caja.current!, t = valor.slice(a, z) || ejemplo;
    poner(a, z, antes + t + despues, [a + antes.length, a + antes.length + t.length]);
  };
  // Cada línea elegida lleva su marca; volver a pulsar la quita.
  const lineas = (marca: string) => {
    const { selectionStart: s, selectionEnd: e } = caja.current!, a = valor.lastIndexOf('\n', s - 1) + 1, fin = valor.indexOf('\n', e), z = fin < 0 ? valor.length : fin;
    const l = valor.slice(a, z).split('\n'), quitar = l.every(x => x.startsWith(marca));
    const texto = l.map(x => quitar ? x.slice(marca.length) : marca + x.replace(/^(## |- |> )/, '')).join('\n');
    // Separado del párrafo de antes: pegado a él no se ve como subtítulo ni como cita.
    const hueco = !quitar && a > 0 && valor[a - 2] !== '\n' ? '\n' : '';
    poner(a, z, hueco + texto, [a + hueco.length + texto.length, a + hueco.length + texto.length]);
  };
  return <div className={clase}>
    <label htmlFor={id}>{etiqueta}</label>
    {!desactivado && <div className={fm.formato} role="group" aria-label="Formato del texto">
      <button type="button" onClick={() => rodear('**', '**', 'texto en negrita')}><Bold size={15} aria-hidden />Negrita</button>
      {LINEA.map(([nombre, marca, Icono]) => <button key={nombre} type="button" onClick={() => lineas(marca)}><Icono size={15} aria-hidden />{nombre}</button>)}
      <button type="button" onClick={() => rodear('[', '](https://)', 'texto del enlace')}><Link2 size={15} aria-hidden />Enlace</button>
    </div>}
    <textarea ref={caja} id={id} className={ui.textarea} rows={11} maxLength={max} disabled={desactivado} value={valor} onChange={e => cambiar(e.target.value)} />
    {ayuda}
  </div>;
}
