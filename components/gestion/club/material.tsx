'use client';

import { useState } from 'react';
import { Box, BriefcaseMedical, Check, Dumbbell, MapPin, PackageOpen, Plus, Shirt, Trophy, Warehouse, type LucideIcon } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import { diasEntre } from '../economia/apuntes';
import k from '../kit.module.css';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Avatar } from '../recurso';
import { plural } from '../resumenes';
import ui from '../ui.module.css';
import s from './material.module.css';

export interface Material { id: string; nombre: string; categoria: string; cantidad: number; minimo: number; ubicacion: string | null; estado: 'bueno' | 'regular' | 'reponer'; notas: string | null; [k: string]: unknown }
export interface Prestamo { id: string; material_id: string; cantidad: number; responsable: string; equipo_id: string | null; salida: string | null; devolucion_prevista: string | null; devuelto: string | null; [k: string]: unknown }

const CATEGORIA: Record<string, [string, string, LucideIcon]> = {
  entrenamiento: ['Entrenamiento', '#1763c6', Dumbbell], partido: ['Partido', '#b4102f', Trophy], equipacion: ['Equipación', '#7c3aed', Shirt], botiquin: ['Botiquín', '#0e7f8c', BriefcaseMedical], instalacion: ['Instalación', '#475569', Warehouse], otro: ['Otro', '#64748b', Box],
};
export const reponer = (m: Pick<Material, 'cantidad' | 'minimo' | 'estado'>) => m.cantidad < m.minimo || m.estado === 'reponer';

export function Inventario({ material, prestamos, opciones, puedeEscribir }: { material: Material[]; prestamos: Prestamo[]; opciones: Opciones; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todo' | 'reponer'>('todo');
  const [sitio, setSitio] = useState('');
  const editor = useEditor(opciones), q = normal(buscar.trim());
  const fuera = (id: string) => prestamos.filter(p => p.material_id === id && !p.devuelto).reduce((a, p) => a + p.cantidad, 0);
  const sitios = [...new Set(material.map(m => m.ubicacion).filter(x => !!x))] as string[];
  const base = material.filter(m => (!q || normal(`${m.nombre} ${m.ubicacion ?? ''}`).includes(q)) && (!sitio || m.ubicacion === sitio)), lista = base.filter(m => ver === 'todo' || reponer(m));
  return <section className={ui.section} aria-label="Inventario">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Buscar material…" etiqueta="Buscar material" />
      <Segmento etiqueta="Cuál" valor={ver} cambiar={setVer} opciones={[{ valor: 'todo', texto: 'Todo', n: base.length }, { valor: 'reponer', texto: 'Hay que reponer', n: base.filter(reponer).length, tono: 'critico' }]} />
      {sitios.length > 1 && <Desplegable etiqueta="Dónde está" valor={sitio} cambiar={setSitio} todos="En cualquier sitio" opciones={sitios.map(x => [x, x] as const)} />}
    </div>
    {!lista.length ? <p className={ui.empty}>{material.length ? 'Nada coincide.' : 'Todavía no hay material apuntado.'}</p> : <div className={ls.grupos}>{Object.entries(CATEGORIA).map(([c, [nombre, color, Icono]]) => {
      const l = lista.filter(m => (m.categoria in CATEGORIA ? m.categoria : 'otro') === c).sort((a, b) => Number(reponer(b)) - Number(reponer(a)) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
      if (!l.length) return null;
      return <section key={c} className={ls.grupo} style={conColor(color)}>
        <div className={ls.grupoCab}><Icono size={18} color={color} aria-hidden /><h3>{nombre}</h3><small>{plural(l.length, 'artículo', 'artículos')}</small></div>
        <ul className={ls.filas}>{l.map(m => {
          const bajo = m.cantidad < m.minimo, f = fuera(m.id), tope = Math.max(m.cantidad, m.minimo * 1.5, 1);
          return <li key={m.id} className={`${ls.fila} ${s.material}`}>
            <span className={ls.texto}><button type="button" onClick={() => editor.abrir('material', m as Fila, { escribir: puedeEscribir })}>{m.nombre}</button>{m.ubicacion && <small className={s.sitio}><MapPin size={13} aria-hidden />{m.ubicacion}</small>}</span>
            <span className={s.nivel}><span className={ls.pista}><i style={{ width: `${m.cantidad / tope * 100}%`, background: bajo ? '#c62828' : '#157a43' }} />{m.minimo > 0 && <span className={ls.marca} style={{ left: `${m.minimo / tope * 100}%` }} />}</span>
              <small>{m.minimo ? bajo ? `Faltan ${m.minimo - m.cantidad} para el mínimo de ${m.minimo}` : `Mínimo ${m.minimo}` : 'Sin mínimo'}</small></span>
            <span className={ls.importe}>{m.cantidad}{f > 0 && <small>{f} prestados</small>}</span>
            <span className={ls.pill} style={conColor(m.estado === 'bueno' ? '#157a43' : m.estado === 'regular' ? '#b87708' : '#c62828')}>{m.estado === 'bueno' ? 'Buen estado' : m.estado === 'regular' ? 'Regular' : 'Reponer'}</span>
            <span className={ls.acciones}>{puedeEscribir && <button type="button" className={ui.btnSec} onClick={() => editor.abrir('material_prestamos', null, { fijos: { material_id: m.id, salida: diaMadrid() }, titulo: `Prestar ${m.nombre}` })}><PackageOpen size={16} aria-hidden />Prestar</button>}</span>
          </li>;
        })}</ul>
      </section>;
    })}</div>}
    {editor.dialogo}
  </section>;
}

export function Prestamos({ prestamos, opciones, puedeEscribir }: { prestamos: Prestamo[]; opciones: Opciones; puedeEscribir: boolean }) {
  const editor = useEditor(opciones), g = useGuardar(), hoy = diaMadrid();
  const material = Object.fromEntries((opciones.material ?? []).map(o => [o.id, o.label])), equipo = Object.fromEntries((opciones.equipos ?? []).map(o => [o.id, o.label]));
  const tarde = (p: Prestamo) => !p.devuelto && !!p.devolucion_prevista && p.devolucion_prevista < hoy;
  const grupos: [string, string, string, Prestamo[]][] = [
    ['Tenían que haberlo devuelto', 'Reclamar', '#c62828', prestamos.filter(tarde)], ['Prestado ahora', 'En plazo', '#1763c6', prestamos.filter(p => !p.devuelto && !tarde(p))], ['Devuelto', 'Terminado', '#157a43', prestamos.filter(p => p.devuelto)],
  ];
  return <section className={ui.section} aria-label="Préstamos">
    {puedeEscribir && <div className={ls.barra}><div className={ls.fin}><button type="button" className={ui.btn} onClick={() => editor.abrir('material_prestamos', null, { fijos: { salida: hoy } })}><Plus size={16} aria-hidden />Apuntar préstamo</button></div></div>}
    {g.aviso}
    {!prestamos.length ? <div className={k.vacio}><PackageOpen size={34} aria-hidden /><strong>Nadie tiene material prestado</strong><p>Apunta aquí quién se lleva algo y cuándo lo devuelve.</p></div> : <div className={ls.grupos}>{grupos.filter(([, , , l]) => l.length).map(([titulo, nota, color, l]) => <section key={titulo} className={ls.grupo} style={conColor(color)}>
      <div className={ls.grupoCab}><h3>{titulo}</h3><small>{nota} · {plural(l.length, 'préstamo', 'préstamos')}</small></div>
      <ul className={ls.filas}>{l.map(p => {
        const d = p.devolucion_prevista ? diasEntre(hoy, p.devolucion_prevista) : null;
        return <li key={p.id} className={`${ls.fila} ${s.prestamo}`}>
          <span className={ls.quien}><Avatar nombre={p.responsable} /><span className={ls.texto}><button type="button" onClick={() => editor.abrir('material_prestamos', p as Fila, { escribir: puedeEscribir })}>{p.responsable}</button><small>{equipo[p.equipo_id ?? ''] ?? 'Sin equipo'}</small></span></span>
          <span className={s.que}><b>{p.cantidad}</b>{material[p.material_id] ?? 'Material'}</span>
          <span className={ls.dato}>{p.devuelto ? `Devuelto el ${fecha(p.devuelto)}` : d === null ? 'Sin fecha de vuelta' : <><b>{d < 0 ? `${plural(-d, 'día', 'días')} de retraso` : d === 0 ? 'Vuelve hoy' : `Vuelve en ${plural(d, 'día', 'días')}`}</b><br />{fecha(p.devolucion_prevista)}</>}</span>
          <span className={ls.acciones}>{!p.devuelto && puedeEscribir && <button type="button" className={ui.btnSec} disabled={g.enCurso === p.id} onClick={() => g.guardar('material_prestamos', { id: p.id, devuelto: hoy }, `${p.responsable} ha devuelto ${p.cantidad} × ${material[p.material_id] ?? 'material'}.`)}><Check size={16} aria-hidden />Devuelto</button>}</span>
        </li>;
      })}</ul>
    </section>)}</div>}
    {editor.dialogo}
  </section>;
}
