'use client';

import { useState } from 'react';
import { ClipboardPen, Coffee, HandHeart, MessageCircle, Pencil, Phone, Plus, ShieldCheck, Ticket, TriangleAlert, Trophy, Wrench, type LucideIcon } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, fecha, fechaCorta, hora, sumarDias } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import { telefonoWhatsapp } from '../economia/apuntes';
import k from '../kit.module.css';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Hoja } from '../previas';
import { Avatar } from '../recurso';
import { plural, porDias, vigencia } from '../resumenes';
import ui from '../ui.module.css';
import s from './voluntarios.module.css';

export interface Voluntario { id: string; nombre: string; email: string | null; telefono: string | null; familia_id: string | null; puestos: string[]; certificado_caduca: string | null; activo: boolean; notas: string | null; [k: string]: unknown }
export interface Turno { id: string; titulo: string; puesto: string; inicio: string; fin: string; voluntario_id: string | null; notas: string | null; [k: string]: unknown }

const PUESTO: Record<string, [string, string, LucideIcon]> = {
  cantina: ['Cantina', '#92551b', Coffee], mesa: ['Mesa', '#1763c6', ClipboardPen], taquilla: ['Taquilla', '#7c3aed', Ticket], arbitro: ['Árbitro', '#a16207', Trophy], montaje: ['Montaje', '#0e7f8c', Wrench], otro: ['Otro', '#64748b', HandHeart],
};
const puesto = (p: string) => PUESTO[p] ?? [p[0]?.toUpperCase() + p.slice(1), '#64748b', HandHeart] as const;
const diaDe = (t: Turno) => diaMadrid(new Date(t.inicio));

export function Turnos({ turnos, voluntarios, opciones, puedeEscribir }: { turnos: Turno[]; voluntarios: Voluntario[]; opciones: Opciones; puedeEscribir: boolean }) {
  const [ver, setVer] = useState<'proximos' | 'libres' | 'pasados'>('proximos');
  const [tipo, setTipo] = useState('');
  const editor = useEditor(opciones), g = useGuardar(), hoy = diaMadrid(), manana = sumarDias(hoy, 1);
  const persona = Object.fromEntries(voluntarios.map(v => [v.id, v]));
  const base = turnos.filter(t => !tipo || t.puesto === tipo);
  const entra = (t: Turno, v: typeof ver) => v === 'pasados' ? diaDe(t) < hoy : diaDe(t) >= hoy && (v === 'proximos' || !t.voluntario_id);
  const lista = base.filter(t => entra(t, ver)).sort((a, b) => ver === 'pasados' ? b.inicio.localeCompare(a.inicio) : a.inicio.localeCompare(b.inicio));
  const tipos = [...new Set(turnos.map(t => t.puesto))];
  /** Quien ya tiene otro turno a esa hora no se puede poner en dos sitios. */
  const ocupado = (v: Voluntario, t: Turno) => turnos.some(x => x.id !== t.id && x.voluntario_id === v.id && x.inicio < t.fin && x.fin > t.inicio);

  return <section className={ui.section} aria-label="Turnos">
    <div className={ls.barra}>
      <Segmento etiqueta="Cuáles" valor={ver} cambiar={setVer} opciones={[{ valor: 'proximos', texto: 'Próximos', n: base.filter(t => entra(t, 'proximos')).length }, { valor: 'libres', texto: 'Sin cubrir', n: base.filter(t => entra(t, 'libres')).length, tono: 'critico' }, { valor: 'pasados', texto: 'Pasados', n: base.filter(t => entra(t, 'pasados')).length }]} />
      {tipos.length > 1 && <Desplegable etiqueta="Puesto" valor={tipo} cambiar={setTipo} todos="Todos los puestos" opciones={tipos.map(t => [t, puesto(t)[0]] as const)} />}
    </div>
    {g.aviso}
    {!lista.length ? <p className={ui.empty}>{ver === 'libres' ? 'Todos los turnos próximos están cubiertos.' : ver === 'pasados' ? 'No hay turnos pasados.' : 'No hay turnos próximos.'}</p> : <div className={s.dias}>{porDias(lista, diaDe).map(([d, l]) => {
      const libres = l.filter(t => !t.voluntario_id).length;
      return <section key={d} className={s.dia} style={conColor(libres && ver !== 'pasados' ? '#c62828' : '#1b1b22')}>
        <div className={s.fecha}><Hoja iso={`${d}T12:00:00Z`} /><small>{d === hoy ? 'Hoy' : d === manana ? 'Mañana' : ''}</small></div>
        <ul>{l.map(t => {
          const [nombre, color, Icono] = puesto(t.puesto), v = persona[t.voluntario_id ?? ''];
          const activos = voluntarios.filter(x => x.activo && !ocupado(x, t)), saben = activos.filter(x => x.puestos?.includes(t.puesto)), otros = activos.filter(x => !saben.includes(x));
          const wa = telefonoWhatsapp(v?.telefono ?? null);
          return <li key={t.id} className={s.turno} data-libre={!t.voluntario_id || undefined} style={conColor(color)}>
            <span className={ls.icono}><Icono size={18} aria-hidden /></span>
            <span className={ls.texto}><button type="button" onClick={() => editor.abrir('turnos', t as Fila, { escribir: puedeEscribir })}>{t.titulo}</button><small>{nombre}{t.notas ? ` · ${t.notas}` : ''}</small></span>
            <b className={s.hora}>{hora(t.inicio)} – {hora(t.fin)}</b>
            {t.voluntario_id ? <span className={s.quien}><Avatar nombre={v?.nombre ?? '?'} /><span>{v?.nombre ?? 'Voluntario'}</span>
              {wa && ver !== 'pasados' && <a className={ls.botonIcono} target="_blank" rel="noreferrer" aria-label={`Recordar por WhatsApp a ${v!.nombre}`} title="Abrir WhatsApp con el recordatorio escrito"
                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hola, ${v!.nombre.split(' ')[0]}: te recordamos tu turno en el Retuerto Sport: ${t.titulo}, ${fechaCorta(t.inicio)} de ${hora(t.inicio)} a ${hora(t.fin)}. ¡Gracias por ayudar!`)}`}><MessageCircle size={16} aria-hidden /></a>}</span>
              : puedeEscribir && ver !== 'pasados' ? <select className={`${ui.select} ${s.asignar}`} aria-label={`Quién cubre ${t.titulo}`} value="" disabled={g.enCurso === t.id}
                  onChange={e => { const x = persona[e.target.value]; if (x) g.guardar('turnos', { id: t.id, voluntario_id: x.id }, `${x.nombre} cubre «${t.titulo}».`); }}>
                  <option value="">Sin cubrir: elegir persona…</option>
                  {saben.length > 0 && <optgroup label={`Ayudan en ${nombre.toLowerCase()}`}>{saben.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>}
                  {otros.length > 0 && <optgroup label="Los demás">{otros.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>}
                </select>
              : <span className={ls.pill} style={conColor('#c62828')}>Sin cubrir</span>}
          </li>;
        })}</ul>
      </section>;
    })}</div>}
    {editor.dialogo}
  </section>;
}

export function Personas({ voluntarios, turnos, opciones, puedeEscribir }: { voluntarios: Voluntario[]; turnos: Turno[]; opciones: Opciones; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todos' | 'mal' | 'baja'>('todos');
  const [tipo, setTipo] = useState('');
  const editor = useEditor(opciones), hoy = diaMadrid(), q = normal(buscar.trim());
  const mal = (v: Voluntario) => vigencia(v.certificado_caduca, hoy) !== 'bien';
  const base = voluntarios.filter(v => (!q || normal(`${v.nombre} ${v.telefono ?? ''}`).includes(q)) && (!tipo || v.puestos?.includes(tipo)));
  const entra = (v: Voluntario, x: typeof ver) => x === 'baja' ? !v.activo : v.activo && (x === 'todos' || mal(v)), lista = base.filter(v => entra(v, ver)), bajas = base.filter(v => !v.activo).length;
  const tipos = [...new Set(voluntarios.flatMap(v => v.puestos ?? []))];
  return <section className={ui.section} aria-label="Personas voluntarias">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Nombre o teléfono…" etiqueta="Buscar voluntarios" />
      <Segmento etiqueta="Cuáles" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Activos', n: base.filter(v => v.activo).length }, { valor: 'mal', texto: 'Certificado por revisar', n: base.filter(v => entra(v, 'mal')).length, tono: 'critico' }, ...(bajas ? [{ valor: 'baja' as const, texto: 'De baja', n: bajas }] : [])]} />
      {tipos.length > 1 && <Desplegable etiqueta="Puesto" valor={tipo} cambiar={setTipo} todos="Todos los puestos" opciones={tipos.map(t => [t, puesto(t)[0]] as const)} />}
    </div>
    {!lista.length ? <p className={ui.empty}>{voluntarios.length ? 'Nadie coincide.' : 'Todavía no hay voluntarios.'}</p> : <ul className={k.rejilla}>{lista.map(v => {
      const c = vigencia(v.certificado_caduca, hoy), color = c === 'bien' ? '#157a43' : c === 'pronto' ? '#b87708' : '#c62828', proximo = turnos.filter(t => t.voluntario_id === v.id && diaDe(t) >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
      const wa = telefonoWhatsapp(v.telefono), hechos = turnos.filter(t => t.voluntario_id === v.id && diaDe(t) < hoy).length;
      return <li key={v.id} className={k.tarjeta} style={conColor(v.activo ? color : '#94a3b8')} data-apagada={!v.activo || undefined}>
        <span className={ls.quien}><Avatar nombre={v.nombre} /><h3><button type="button" onClick={() => editor.abrir('voluntarios', v as Fila, { escribir: puedeEscribir })}>{v.nombre}</button></h3></span>
        <span className={s.puestos}>{(v.puestos ?? []).map(p => { const [n, cl, I] = puesto(p); return <span key={p} className={ls.pill} style={conColor(cl)}><I size={13} aria-hidden />{n}</span>; })}{!v.puestos?.length && <small className={k.nota}>Sin puesto apuntado</small>}</span>
        <p className={s.certificado}>{c === 'bien' ? <ShieldCheck size={17} aria-hidden /> : <TriangleAlert size={17} aria-hidden />}<span>{c === 'falta' ? 'Falta el certificado de delitos sexuales' : `Certificado ${c === 'caducado' ? 'caducado el' : 'hasta el'} ${fecha(v.certificado_caduca)}`}</span></p>
        <p className={k.nota}>{proximo ? `Próximo turno: ${proximo.titulo}, ${fechaCorta(proximo.inicio)}` : 'Sin turnos próximos'}{hechos ? ` · ${plural(hechos, 'turno hecho', 'turnos hechos')}` : ''}</p>
        <div className={k.tarjetaPie}>
          {v.telefono ? <a className={s.tel} href={`tel:${v.telefono.replace(/[^\d+]/g, '')}`}><Phone size={15} aria-hidden />{v.telefono}</a> : <span className={k.nota}>Sin teléfono</span>}
          <span className={k.fin}>{wa && <a className={ls.botonIcono} href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${v.nombre}`} title="Abrir WhatsApp"><MessageCircle size={16} aria-hidden /></a>}
            {puedeEscribir && <button type="button" className={ls.botonIcono} onClick={() => editor.abrir('voluntarios', v as Fila)} aria-label={`Editar a ${v.nombre}`}><Pencil size={16} aria-hidden /></button>}</span>
        </div>
      </li>;
    })}</ul>}
    {editor.dialogo}
  </section>;
}

/** Los dos botones de añadir de la cabecera. */
export function AnadirVoluntariado({ opciones }: { opciones: Opciones }) {
  const editor = useEditor(opciones);
  return <><button type="button" className={ui.btnSec} onClick={() => editor.abrir('voluntarios', null)}><Plus size={17} aria-hidden />Añadir persona</button>
    <button type="button" className={ui.btn} onClick={() => editor.abrir('turnos', null)}><Plus size={17} aria-hidden />Añadir turno</button>{editor.dialogo}</>;
}
