'use client';

import { useState } from 'react';
import { Check, ChevronRight, Clock, Eye, Plus, TriangleAlert, X } from 'lucide-react';
import { categoriaDe, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor } from '../editor';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { plural, situacionDoc, type Documento, type SituacionDoc } from '../resumenes';
import ui from '../ui.module.css';
import type { Hijo } from './familias';
import s from './documentos.module.css';

const TIPOS = [['licencia', 'Licencia', 'Licencia federativa'], ['reconocimiento_medico', 'Médico', 'Reconocimiento médico'], ['autorizacion_imagen', 'Imagen', 'Autorización de imagen'], ['rgpd', 'Datos', 'Protección de datos'],
  ['dni', 'DNI', 'DNI'], ['seguro', 'Seguro', 'Seguro'], ['otro', 'Otro', 'Otro']] as const;
const SIT: Record<SituacionDoc, { texto: string; color: string; Icono: typeof Check }> = {
  caducado: { texto: 'Caducado', color: '#c62828', Icono: TriangleAlert }, rechazado: { texto: 'Rechazado', color: '#c62828', Icono: X }, pronto: { texto: 'Caduca pronto', color: '#b87708', Icono: Clock },
  pendiente: { texto: 'Pendiente', color: '#b87708', Icono: Clock }, revisar: { texto: 'Por revisar', color: '#1763c6', Icono: Eye }, bien: { texto: 'En regla', color: '#157a43', Icono: Check },
};
type Ver = 'todos' | 'mal' | 'pronto' | 'pendiente' | 'revisar';
const ENTRA: Record<Ver, SituacionDoc[] | null> = { todos: null, mal: ['caducado', 'rechazado'], pronto: ['pronto'], pendiente: ['pendiente'], revisar: ['revisar'] };

/** Cuadro por equipo: cada jugador con el estado de cada documento. */
export function Documentacion({ documentos, jugadores, equipos, opciones, puedeEscribir }: { documentos: Documento[]; jugadores: Hijo[]; equipos: EquipoPanel[]; opciones: Opciones; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<Ver>('todos');
  const [equipo, setEquipo] = useState('');
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const editor = useEditor(opciones), hoy = diaMadrid(), q = normal(buscar.trim());
  const doc = new Map(documentos.map(d => [`${d.jugador_id}|${d.tipo}`, d]));
  const tipos = TIPOS.filter(([t]) => t !== 'otro' || documentos.some(d => d.tipo === 'otro'));
  const de = (j: Hijo) => tipos.map(([t]) => doc.get(`${j.id}|${t}`)).filter(d => !!d);
  const nombre = (j: Hijo) => `${j.nombre} ${j.apellidos ?? ''}`.trim();
  const entra = (j: Hijo, v: Ver) => !ENTRA[v] || de(j).some(d => ENTRA[v]!.includes(situacionDoc(d, hoy)));
  const base = jugadores.filter(j => j.activo && (!equipo || j.equipo_id === equipo) && (!q || normal(nombre(j)).includes(q)));
  const filtrando = !!q || !!equipo || ver !== 'todos';
  const grupos = [...equipos.map(e => ({ id: e.id, nombre: e.nombre, color: categoriaDe(e.categoria).color })), { id: '', nombre: 'Sin equipo', color: '#64748b' }]
    .map(g => ({ ...g, l: base.filter(j => (j.equipo_id ?? '') === g.id && entra(j, ver)) })).filter(g => g.l.length);

  return <section className={ui.section} aria-label="Documentos por equipo">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Buscar jugador…" etiqueta="Buscar jugador" />
      <Segmento etiqueta="Situación" valor={ver} cambiar={setVer} opciones={([['todos', 'Todos'], ['mal', 'Caducados'], ['pronto', 'Caducan pronto'], ['pendiente', 'Pendientes'], ['revisar', 'Por revisar']] as [Ver, string][])
        .map(([valor, texto]) => ({ valor, texto, n: base.filter(j => entra(j, valor)).length, tono: valor === 'mal' ? 'critico' as const : undefined }))} />
      <Desplegable etiqueta="Equipo" valor={equipo} cambiar={setEquipo} todos="Todos los equipos" opciones={equipos.map(e => [e.id, e.nombre] as const)} />
    </div>
    <ul className={s.leyenda} aria-label="Colores">{(['bien', 'revisar', 'pendiente', 'caducado'] as const).map(x => { const { Icono, color, texto } = SIT[x]; return <li key={x} style={conColor(color)}><i><Icono size={12} aria-hidden /></i>{x === 'pendiente' ? 'Pendiente o caduca pronto' : x === 'caducado' ? 'Caducado o rechazado' : texto}</li>; })}<li><i data-vacio="">–</i>Sin apuntar</li></ul>
    {!grupos.length ? <p className={ui.empty}>{jugadores.length ? 'Ningún jugador coincide.' : 'Todavía no hay jugadores.'}</p> : <div className={ls.grupos}>{grupos.map((g, i) => {
      const abierto = abiertos[g.id] ?? (filtrando || i === 0), ds = g.l.flatMap(de), mal = ds.filter(d => ['caducado', 'rechazado'].includes(situacionDoc(d, hoy))).length, medio = ds.filter(d => ['pendiente', 'pronto'].includes(situacionDoc(d, hoy))).length;
      return <section key={g.id || 'x'} className={ls.grupo} style={conColor(g.color)}>
        <button type="button" className={ls.grupoCab} aria-expanded={abierto} onClick={() => setAbiertos(v => ({ ...v, [g.id]: !abierto }))}>
          <ChevronRight size={18} className={ls.giro} aria-hidden /><strong>{g.nombre}</strong><small>{plural(g.l.length, 'jugador', 'jugadores')}</small>
          <span className={s.resumen}>{mal > 0 && <span className={ls.pill} style={conColor('#c62828')}>{plural(mal, 'caducado', 'caducados')}</span>}{medio > 0 && <span className={ls.pill} style={conColor('#b87708')}>{plural(medio, 'pendiente', 'pendientes')}</span>}
            {!ds.length ? <span className={ls.pill}>Nada apuntado</span> : !mal && !medio && <span className={ls.pill} style={conColor('#157a43')}>Sin pendientes</span>}</span>
        </button>
        {abierto && <div className={s.cuadro} style={{ ['--n' as string]: tipos.length }}>
          <div className={s.cabecera} aria-hidden><span>Jugador</span>{tipos.map(([t, corto, largo]) => <span key={t} title={largo}>{corto}</span>)}</div>
          {g.l.map(j => <div key={j.id} className={s.filaJ}><strong>{nombre(j)}</strong>
            {tipos.map(([t, corto, largo]) => {
              const d = doc.get(`${j.id}|${t}`);
              if (!d) return puedeEscribir ? <button key={t} type="button" className={s.celda} data-vacio="" title={`${largo}: sin apuntar`} aria-label={`${largo} de ${nombre(j)}: sin apuntar. Añadir`} onClick={() => editor.abrir('documentos', null, { fijos: { jugador_id: j.id, tipo: t }, titulo: `Añadir ${largo}` })}><small>{corto}</small><Plus size={14} aria-hidden /></button>
                : <span key={t} className={s.celda} data-vacio="" title={`${largo}: sin apuntar`}><small>{corto}</small>–</span>;
              const { texto, color, Icono } = SIT[situacionDoc(d, hoy)], titulo = `${largo}: ${texto.toLowerCase()}${d.caduca ? ` · caduca el ${fecha(d.caduca)}` : ''}`;
              return <button key={t} type="button" className={s.celda} style={conColor(color)} title={titulo} aria-label={`${nombre(j)}. ${titulo}`} onClick={() => editor.abrir('documentos', d as Fila, { escribir: puedeEscribir })}><small>{corto}</small><Icono size={16} aria-hidden /></button>;
            })}</div>)}
        </div>}
      </section>;
    })}</div>}
    {editor.dialogo}
  </section>;
}
