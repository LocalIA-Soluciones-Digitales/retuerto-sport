'use client';

import { useState } from 'react';
import { ExternalLink, Globe, Mail, Pencil, Phone, Plus, RefreshCw, User } from 'lucide-react';
import { diaMadrid, euros, fecha, sumarDias } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor } from '../editor';
import k from '../kit.module.css';
import { Buscador, conColor, normal } from '../listas';
import ls from '../listas.module.css';
import { LogoPatrocinador } from '../previas';
import { avancePeriodo, enLaWeb, estadoPatrocinio, plural, vigencia, type EstadoPatrocinio, type Patrocinador } from '../resumenes';
import ui from '../ui.module.css';
import { diasEntre } from './apuntes';
import s from './patrocinio.module.css';

const ESTADO: Record<EstadoPatrocinio, { titulo: string; uno: string; nota: string; color: string }> = {
  activo: { titulo: 'Activos', uno: 'Activo', nota: 'Acuerdos en marcha', color: '#157a43' },
  negociando: { titulo: 'En conversación', uno: 'En conversación', nota: 'Todavía sin cerrar', color: '#1763c6' },
  vencido: { titulo: 'Vencidos', uno: 'Vencido', nota: 'Toca hablar de la renovación', color: '#c62828' },
  baja: { titulo: 'Ya no patrocinan', uno: 'Baja', nota: 'Histórico', color: '#64748b' },
};
/** Acuerdo nuevo que empieza donde acaba el anterior y dura un año. */
const renovado = (p: Patrocinador) => {
  const inicio = p.fin ? sumarDias(p.fin, 1) : diaMadrid();
  const fin = sumarDias(`${Number(inicio.slice(0, 4)) + 1}${inicio.slice(4)}`, -1);
  return { ...p, estado: 'activo' as const, inicio, fin };
};

export function Patrocinadores({ patrocinadores, puedeEscribir }: { patrocinadores: Patrocinador[]; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const editor = useEditor({}), hoy = diaMadrid(), q = normal(buscar.trim());
  const visibles = patrocinadores.filter(p => !q || normal(`${p.nombre} ${p.contacto ?? ''} ${p.contraprestaciones ?? ''}`).includes(q));
  return <section className={ui.section} style={{ gap: 20 }} aria-label="Patrocinadores">
    {patrocinadores.length > 6 && <div className={ls.barra}><Buscador valor={buscar} cambiar={setBuscar} placeholder="Empresa o contacto…" etiqueta="Buscar patrocinadores" /></div>}
    {!visibles.length && <p className={ui.empty}>{patrocinadores.length ? 'Ninguna empresa coincide.' : 'Todavía no hay patrocinadores.'}</p>}
    {(Object.keys(ESTADO) as EstadoPatrocinio[]).map(e => {
      const l = visibles.filter(p => estadoPatrocinio(p, hoy) === e).sort((a, b) => b.importe_centimos - a.importe_centimos || a.nombre.localeCompare(b.nombre, 'es'));
      if (!l.length) return null;
      const total = l.reduce((a, p) => a + p.importe_centimos, 0);
      return <div key={e} className={ui.section}>
        <h2 className={k.grupoTitulo}>{ESTADO[e].titulo}<small>{ESTADO[e].nota} · {plural(l.length, 'empresa', 'empresas')}</small>{total > 0 && <span>{euros(total)}</span>}</h2>
        <ul className={k.rejilla}>{l.map(p => <Tarjeta key={p.id} p={p} estado={e} hoy={hoy} editar={() => editor.abrir('patrocinadores', p as Fila, { escribir: puedeEscribir })}
          renovar={puedeEscribir ? () => editor.abrir('patrocinadores', renovado(p) as Fila) : undefined} puedeEscribir={puedeEscribir} />)}
          {e === 'activo' && puedeEscribir && !q && <li><button type="button" className={s.nuevo} onClick={() => editor.abrir('patrocinadores', null)}><Plus size={26} aria-hidden />Añadir patrocinador</button></li>}
        </ul>
      </div>;
    })}
    {editor.dialogo}
  </section>;
}

function Tarjeta({ p, estado, hoy, editar, renovar, puedeEscribir }: { p: Patrocinador; estado: EstadoPatrocinio; hoy: string; editar: () => void; renovar?: () => void; puedeEscribir: boolean }) {
  const w = enLaWeb(p.nombre), avance = avancePeriodo(p.inicio, p.fin, hoy), v = vigencia(p.fin, hoy), quedan = p.fin ? diasEntre(hoy, p.fin) : null;
  const pronto = estado === 'activo' && v === 'pronto', color = pronto ? '#b87708' : ESTADO[estado].color;
  const cambio = (p.contraprestaciones ?? '').split(/\n|;/).map(t => t.trim()).filter(Boolean);
  return <li className={k.tarjeta} style={conColor(color)} data-apagada={estado === 'baja' || undefined}>
    <LogoPatrocinador nombre={p.nombre} />
    <div className={s.cab}><h3><button type="button" onClick={editar}>{p.nombre}</button></h3><span className={ls.pill}>{pronto ? `Vence en ${plural(quedan!, 'día', 'días')}` : ESTADO[estado].uno}</span></div>
    <p className={s.importe}>{p.importe_centimos ? <b>{euros(p.importe_centimos)}</b> : <span>Sin importe apuntado</span>}</p>
    {avance !== null ? <div className={s.periodo}><span className={ls.pista}><i style={{ width: `${avance * 100}%`, background: color }} /></span><small><span>{fecha(p.inicio)}</span><span>{fecha(p.fin)}</span></small></div>
      : <p className={k.nota}>{p.inicio || p.fin ? `${p.inicio ? `Desde el ${fecha(p.inicio)}` : ''}${p.inicio && p.fin ? ' ' : ''}${p.fin ? `${p.inicio ? 'hasta' : 'Hasta'} el ${fecha(p.fin)}` : ''}` : 'Sin fechas apuntadas'}</p>}
    {cambio.length > 0 && <div><p className={s.titulillo}>A cambio</p><ul className={s.cambio}>{cambio.map(t => <li key={t}>{t}</li>)}</ul></div>}
    {p.contacto && <p className={k.linea}><User size={15} aria-hidden />{p.contacto}</p>}
    {p.telefono && <p className={k.linea}><Phone size={15} aria-hidden /><a href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}>{p.telefono}</a></p>}
    {p.email && <p className={k.linea}><Mail size={15} aria-hidden /><a href={`mailto:${p.email}`}>{p.email}</a></p>}
    <div className={k.tarjetaPie}>
      {w ? <a className={s.web} href={w.url} target="_blank" rel="noreferrer"><Globe size={15} aria-hidden />Sale en la web<ExternalLink size={13} aria-hidden /></a> : <span className={k.nota}>No sale en la web</span>}
      <span className={k.fin}>
        {renovar && (estado === 'vencido' || pronto) && <button type="button" className={ui.btnSec} onClick={renovar}><RefreshCw size={15} aria-hidden />Renovar</button>}
        {puedeEscribir && <button type="button" className={ls.botonIcono} onClick={editar} aria-label={`Editar ${p.nombre}`}><Pencil size={16} aria-hidden /></button>}
      </span>
    </div>
  </li>;
}
