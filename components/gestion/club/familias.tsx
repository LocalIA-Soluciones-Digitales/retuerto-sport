'use client';

import { useState } from 'react';
import { BadgeCheck, Check, ChevronRight, KeyRound, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, X } from 'lucide-react';
import { categoriaDe, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, fecha, fechaCorta } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import { telefonoWhatsapp } from '../economia/apuntes';
import k from '../kit.module.css';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Avatar } from '../recurso';
import { plural } from '../resumenes';
import ui from '../ui.module.css';
import s from './familias.module.css';

export interface Familia { id: string; nombre: string; telefono: string | null; direccion: string | null; socio: boolean; numero_socio: number | null; activa: boolean; notas: string | null; [k: string]: unknown }
export interface Tutor { id: string; familia_id: string; nombre: string; email: string; telefono: string | null; [k: string]: unknown }
export interface Hijo { id: string; nombre: string; apellidos: string | null; equipo_id: string | null; familia_id: string | null; activo: boolean }
export interface SolicitudSocio { id: string; familia_id: string; nombre: string; email: string | null; telefono: string | null; mensaje: string | null; estado: 'pendiente' | 'aceptada' | 'rechazada'; created_at: string; [k: string]: unknown }
export interface Mandato { id: string; familia_id: string; titular: string; iban: string; referencia: string; firmado: string | null; activo: boolean; [k: string]: unknown }

const corto = (n: string) => n.replace(/^Familia (de )?/, '');
type Ver = 'activas' | 'socias' | 'sinacceso' | 'baja';
const TANDA = 40;

export function ListaFamilias({ familias, tutores, jugadores, equipos, opciones, puede }: {
  familias: Familia[]; tutores: Tutor[]; jugadores: Hijo[]; equipos: EquipoPanel[]; opciones: Opciones; puede: { familia: boolean; tutor: boolean; jugador: boolean };
}) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<Ver>('activas');
  const [equipo, setEquipo] = useState('');
  const [limite, setLimite] = useState(TANDA);
  const [abierta, setAbierta] = useState<string | null>(null);
  const editor = useEditor(opciones), q = normal(buscar.trim());
  const equipoDe = Object.fromEntries(equipos.map(e => [e.id, e]));
  const hijos = (f: Familia) => jugadores.filter(j => j.familia_id === f.id && j.activo);
  const suyos = (f: Familia) => tutores.filter(t => t.familia_id === f.id);
  const cumple = (f: Familia, v: Ver) => v === 'baja' ? !f.activa : f.activa && (v === 'activas' || (v === 'socias' ? f.socio : !suyos(f).length));
  const base = familias.filter(f => (!equipo || hijos(f).some(j => j.equipo_id === equipo))
    && (!q || normal([f.nombre, f.telefono, f.numero_socio, ...suyos(f).flatMap(t => [t.nombre, t.email, t.telefono]), ...hijos(f).map(j => `${j.nombre} ${j.apellidos ?? ''}`)].join(' ')).includes(q)));
  const visibles = base.filter(f => cumple(f, ver)), n = (v: Ver) => base.filter(f => cumple(f, v)).length;

  return <section className={ui.section} aria-label="Familias">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={v => { setBuscar(v); setLimite(TANDA); }} placeholder="Familia, jugador, teléfono o email…" etiqueta="Buscar familias" />
      <Segmento etiqueta="Cuáles" valor={ver} cambiar={v => { setVer(v); setLimite(TANDA); }} opciones={[{ valor: 'activas', texto: 'Todas', n: n('activas') }, { valor: 'socias', texto: 'Socias', n: n('socias') },
        { valor: 'sinacceso', texto: 'Sin acceso a «Mi club»', n: n('sinacceso'), tono: 'critico' }, ...(n('baja') ? [{ valor: 'baja' as const, texto: 'De baja', n: n('baja') }] : [])]} />
      <Desplegable etiqueta="Equipo" valor={equipo} cambiar={v => { setEquipo(v); setLimite(TANDA); }} todos="Todos los equipos" opciones={equipos.map(e => [e.id, e.nombre] as const)} />
    </div>
    {!visibles.length ? <p className={ui.empty}>{familias.length ? 'Ninguna familia coincide.' : 'Todavía no hay familias.'}</p> : <div className={ls.grupo} style={conColor('#1763c6')}>
      <ul className={ls.filas}>{visibles.slice(0, limite).map(f => {
        const ts = suyos(f), js = hijos(f), on = abierta === f.id, tel = f.telefono ?? ts.find(t => t.telefono)?.telefono ?? null, wa = telefonoWhatsapp(tel);
        return <li key={f.id} className={s.bloque}>
          <div className={`${ls.fila} ${s.familia}`}>
            <span className={ls.quien}><Avatar nombre={corto(f.nombre)} /><span className={ls.texto}>
              <button type="button" aria-expanded={on} onClick={() => setAbierta(on ? null : f.id)}>{f.nombre}</button>
              <small className={s.contacto}>{tel && <a href={`tel:${tel.replace(/[^\d+]/g, '')}`}>{tel}</a>}{ts[0] && <a href={`mailto:${ts[0].email}`}>{ts[0].email}</a>}{!tel && !ts.length && 'Sin contacto'}</small></span></span>
            <span className={s.hijos}>{js.map(j => { const e = equipoDe[j.equipo_id ?? '']; return <span key={j.id} className={ls.pill} style={conColor(categoriaDe(e?.categoria).color)}>{j.nombre}{e && <small>{e.nombre}</small>}</span>; })}{!js.length && <small className={k.nota}>Sin jugadores</small>}</span>
            <span className={s.marcas}>
              {f.socio && <span className={ls.pill} style={conColor('#157a43')}><BadgeCheck size={13} aria-hidden />Socia{f.numero_socio ? ` nº ${f.numero_socio}` : ''}</span>}
              {!ts.length && <span className={ls.pill} style={conColor('#b87708')}><KeyRound size={13} aria-hidden />Sin acceso</span>}
            </span>
            <span className={ls.acciones}>
              {wa && <a className={ls.botonIcono} href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${f.nombre}`} title="Abrir WhatsApp"><MessageCircle size={16} aria-hidden /></a>}
              <button type="button" className={`${ls.botonIcono} ${s.flecha}`} aria-expanded={on} onClick={() => setAbierta(on ? null : f.id)} aria-label={`Ver la ficha de ${f.nombre}`}><ChevronRight size={17} className={ls.giro} aria-hidden /></button>
            </span>
          </div>
          {on && <div className={s.detalle}>
            <div><h4>Tutores con acceso a «Mi club»</h4>
              {ts.map(t => <p key={t.id} className={s.tutor}><span><b>{t.nombre}</b><small><Mail size={13} aria-hidden />{t.email}</small>{t.telefono && <small><Phone size={13} aria-hidden />{t.telefono}</small>}</span>
                {puede.tutor && <button type="button" className={ls.botonIcono} onClick={() => editor.abrir('familia_tutores', t as Fila)} aria-label={`Editar a ${t.nombre}`}><Pencil size={15} aria-hidden /></button>}</p>)}
              {!ts.length && <p className={k.nota}>Nadie de esta familia puede entrar todavía.</p>}
              {puede.tutor && <button type="button" className={ui.btnSec} onClick={() => editor.abrir('familia_tutores', null, { fijos: { familia_id: f.id }, titulo: 'Dar acceso a un tutor' })}><Plus size={15} aria-hidden />Dar acceso</button>}
            </div>
            <div><h4>Jugadores</h4>
              {js.map(j => <p key={j.id} className={s.tutor}><span><b>{j.nombre} {j.apellidos}</b><small>{equipoDe[j.equipo_id ?? '']?.nombre ?? 'Sin equipo'}</small></span></p>)}
              {!js.length && <p className={k.nota}>Ninguno asignado. Se asignan en la ficha del jugador.</p>}
              {puede.jugador && <button type="button" className={ui.btnSec} onClick={() => editor.abrir('jugadores', null, { fijos: { familia_id: f.id } })}><Plus size={15} aria-hidden />Añadir jugador</button>}
            </div>
            <div><h4>La familia</h4>
              {f.direccion && <p className={k.linea}><MapPin size={15} aria-hidden />{f.direccion}</p>}
              <p className={k.nota}>{f.socio ? `Socia del club${f.numero_socio ? ` con el número ${f.numero_socio}` : ''}` : 'No es socia'}{f.activa ? '' : ' · de baja'}</p>
              {f.notas && <p className={k.parrafo}>{f.notas}</p>}
              {puede.familia && <button type="button" className={ui.btnSec} onClick={() => editor.abrir('familias', f as Fila)}><Pencil size={15} aria-hidden />Editar familia</button>}
            </div>
          </div>}
        </li>;
      })}</ul>
      {visibles.length > limite && <button type="button" className={ls.mostrar} onClick={() => setLimite(l => l + TANDA)}>Mostrar más (quedan {visibles.length - limite})</button>}
    </div>}
    {editor.dialogo}
  </section>;
}

export function SolicitudesSocio({ solicitudes, familias, puedeEscribir }: { solicitudes: SolicitudSocio[]; familias: Familia[]; puedeEscribir: boolean }) {
  const g = useGuardar(), familia = Object.fromEntries(familias.map(f => [f.id, f]));
  const pendientes = solicitudes.filter(x => x.estado === 'pendiente'), resueltas = solicitudes.filter(x => x.estado !== 'pendiente');
  return <section className={ui.section} style={{ gap: 18 }} aria-label="Solicitudes de socio">
    {g.aviso}
    {pendientes.length ? <ul className={k.rejilla}>{pendientes.map(x => <li key={x.id} className={k.tarjeta} style={conColor('#1763c6')}>
      <span className={ls.quien}><Avatar nombre={x.nombre} /><span className={ls.texto}><strong>{x.nombre}</strong><small>{familia[x.familia_id]?.nombre ?? 'Familia'} · {fechaCorta(x.created_at)}</small></span></span>
      {x.mensaje && <p className={k.parrafo}>«{x.mensaje}»</p>}
      {x.email && <p className={k.linea}><Mail size={15} aria-hidden /><a href={`mailto:${x.email}`}>{x.email}</a></p>}
      {x.telefono && <p className={k.linea}><Phone size={15} aria-hidden /><a href={`tel:${x.telefono.replace(/[^\d+]/g, '')}`}>{x.telefono}</a></p>}
      {puedeEscribir && <div className={k.tarjetaPie}>
        <button type="button" className={ui.btn} disabled={g.enCurso === x.id} onClick={() => g.guardar('socio_solicitudes', { id: x.id, estado: 'aceptada' }, `${familia[x.familia_id]?.nombre ?? x.nombre} ya es socia del club.`)}><Check size={16} aria-hidden />Hacer socia</button>
        <button type="button" className={ui.btnSec} disabled={g.enCurso === x.id} onClick={() => g.guardar('socio_solicitudes', { id: x.id, estado: 'rechazada' }, `Solicitud de ${x.nombre} rechazada.`)}><X size={16} aria-hidden />Rechazar</button>
      </div>}
    </li>)}</ul> : <div className={k.vacio}><BadgeCheck size={34} aria-hidden /><strong>Ninguna solicitud pendiente</strong><p>Las familias lo piden desde «Mi club». Al aceptar, la familia recibe el siguiente número de socio.</p></div>}
    {resueltas.length > 0 && <div className={ls.grupo} style={conColor('#64748b')}><div className={ls.grupoCab}><strong>Ya respondidas</strong><small>{plural(resueltas.length, 'solicitud', 'solicitudes')}</small></div>
      <ul className={ls.filas}>{resueltas.map(x => <li key={x.id} className={`${ls.fila} ${s.resuelta}`}><span className={ls.texto}><strong>{x.nombre}</strong><small>{familia[x.familia_id]?.nombre ?? ''} · {fechaCorta(x.created_at)}</small></span>
        <span className={ls.pill} style={conColor(x.estado === 'aceptada' ? '#157a43' : '#64748b')}>{x.estado === 'aceptada' ? 'Aceptada' : 'Rechazada'}</span></li>)}</ul></div>}
  </section>;
}

export function Domiciliaciones({ mandatos, opciones }: { mandatos: Mandato[]; opciones: Opciones }) {
  const editor = useEditor(opciones), familia = Object.fromEntries((opciones.familias ?? []).map(f => [f.id, f.label])), hoy = diaMadrid();
  return <section className={ui.section} aria-label="Domiciliaciones">
    <div className={ls.barra}><p className={ls.resumen}>Solo tesorería ve los IBAN.</p><div className={ls.fin}><button type="button" className={ui.btn} onClick={() => editor.abrir('mandatos_sepa', null, { fijos: { firmado: hoy } })}><Plus size={16} aria-hidden />Añadir domiciliación</button></div></div>
    {!mandatos.length ? <p className={ui.empty}>Todavía no hay domiciliaciones.</p> : <div className={ls.grupo} style={conColor('#475569')}><ul className={ls.filas}>{mandatos.map(m => <li key={m.id} className={`${ls.fila} ${s.mandato}`}>
      <span className={ls.quien}><Avatar nombre={corto(familia[m.familia_id] ?? m.titular)} /><span className={ls.texto}><button type="button" onClick={() => editor.abrir('mandatos_sepa', m as Fila)}>{familia[m.familia_id] ?? 'Familia'}</button><small>{m.titular}</small></span></span>
      <span className={s.iban}>{m.iban.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim()}</span>
      <span className={ls.dato}>{m.firmado ? `Firmado el ${fecha(m.firmado)}` : 'Sin fecha de firma'}</span>
      <span className={ls.pill} style={conColor(m.activo ? '#157a43' : '#64748b')}>{m.activo ? 'Activa' : 'Inactiva'}</span>
    </li>)}</ul></div>}
    {editor.dialogo}
  </section>;
}
