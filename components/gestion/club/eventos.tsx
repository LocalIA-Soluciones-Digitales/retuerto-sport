'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Check, ChevronRight, EyeOff, MapPin, Pencil, Plus, Users } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros, fechaCorta } from '@/lib/gestion/formato';
import type { Fila } from '../campos';
import { useEditor, useGuardar } from '../editor';
import k from '../kit.module.css';
import { Buscador, conColor, Desplegable, normal } from '../listas';
import ls from '../listas.module.css';
import { cuandoEs, Hoja, TIPO_EVENTO } from '../previas';
import { plural } from '../resumenes';
import ui from '../ui.module.css';
import s from './eventos.module.css';

export interface Evento {
  id: string; titulo: string; descripcion: string | null; tipo: string; inicio: string; fin: string | null; lugar: string | null; precio_centimos: number; plazas: number | null;
  inscripcion_abierta: boolean; cierre_inscripcion: string | null; equipo_ids: string[]; publicado: boolean; [k: string]: unknown;
}
export interface Inscripcion { id: string; evento_id: string; jugador_id: string; familia_id: string | null; estado: 'pendiente_pago' | 'confirmada' | 'lista_espera' | 'cancelada'; observaciones: string | null; created_at: string; [k: string]: unknown }

const ESTADO: Record<Inscripcion['estado'], [string, string]> = { confirmada: ['Confirmada', '#157a43'], pendiente_pago: ['Falta pagar', '#b87708'], lista_espera: ['En espera', '#1763c6'], cancelada: ['Cancelada', '#64748b'] };
const ORDEN = ['pendiente_pago', 'lista_espera', 'confirmada', 'cancelada'];
/** Ocupan plaza las confirmadas y las que están por pagar. */
const ocupa = (i: Inscripcion) => i.estado === 'confirmada' || i.estado === 'pendiente_pago';

/** `inscripciones`: null si este perfil no puede verlas. */
export function Eventos({ eventos, inscripciones, opciones, puedeEscribir, puedeInscribir, verCobros }: { eventos: Evento[]; inscripciones: Inscripcion[] | null; opciones: Opciones; puedeEscribir: boolean; puedeInscribir: boolean; verCobros: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [tipo, setTipo] = useState('');
  const [pasados, setPasados] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const editor = useEditor(opciones), g = useGuardar(), hoy = diaMadrid(), q = normal(buscar.trim());
  const visibles = eventos.filter(e => (!tipo || e.tipo === tipo) && (!q || normal(`${e.titulo} ${e.lugar ?? ''}`).includes(q)));
  const acaba = (e: Evento) => diaMadrid(new Date(e.fin ?? e.inicio));
  const proximos = visibles.filter(e => acaba(e) >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio)), antes = visibles.filter(e => acaba(e) < hoy).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const tipos = [...new Set(eventos.map(e => e.tipo))];
  const jugador = Object.fromEntries((opciones.jugadores ?? []).map(o => [o.id, o]));
  const equipo = Object.fromEntries((opciones.equipos ?? []).map(o => [o.id, o.label]));

  const tarjeta = (e: Evento) => {
    const [nombreTipo, color] = TIPO_EVENTO[e.tipo] ?? TIPO_EVENTO.otro!, suyas = inscripciones?.filter(i => i.evento_id === e.id) ?? [], dentro = suyas.filter(ocupa).length;
    const porPagar = suyas.filter(i => i.estado === 'pendiente_pago').length, espera = suyas.filter(i => i.estado === 'lista_espera').length, on = abierto === e.id, pasado = acaba(e) < hoy;
    const cerrada = !e.inscripcion_abierta || (!!e.cierre_inscripcion && e.cierre_inscripcion < hoy), lleno = e.plazas !== null && dentro >= e.plazas;
    const estado: [string, string] = pasado ? ['Ya ha pasado', '#64748b'] : !e.publicado ? ['Oculto', '#64748b'] : cerrada ? ['Inscripción cerrada', '#64748b'] : lleno ? ['Completo: lista de espera', '#b87708'] : ['Inscripción abierta', '#157a43'];
    return <article key={e.id} className={`${k.tarjeta} ${s.evento}`} style={conColor(pasado ? '#94a3b8' : color)} data-abierto={on || undefined}>
      <div className={s.cuerpo}>
        <Hoja iso={e.inicio} />
        <div className={s.datos}>
          <p className={s.etiquetas}><span className={k.etiqueta}>{nombreTipo}</span><span className={ls.pill} style={conColor(estado[1])}>{!e.publicado && <EyeOff size={13} aria-hidden />}{estado[0]}</span></p>
          <h3><button type="button" onClick={() => editor.abrir('eventos', e as Fila, { escribir: puedeEscribir })}>{e.titulo}</button></h3>
          <p className={`${k.linea} ${s.cuando}`}>{cuandoEs(e.inicio, e.fin)}{e.lugar && <span><MapPin size={15} aria-hidden />{e.lugar}</span>}</p>
          {e.descripcion && <p className={k.parrafo}>{e.descripcion}</p>}
          <p className={k.nota}>{e.equipo_ids?.length ? `Solo ${e.equipo_ids.map(x => equipo[x]).filter(Boolean).join(', ')}` : 'Para todos los equipos'}{!cerrada && !pasado && e.cierre_inscripcion && ` · se cierra el ${fechaCorta(e.cierre_inscripcion)}`}</p>
        </div>
        <div className={s.plazas}>
          <b>{e.precio_centimos ? euros(e.precio_centimos) : 'Gratis'}</b>
          {inscripciones && <><p><strong>{dentro}</strong>{e.plazas ? ` de ${e.plazas} plazas` : plural(dentro, ' apuntado', ' apuntados').replace(/^\d+/, '')}</p>
            {e.plazas !== null && <span className={ls.pista}><i style={{ width: `${Math.min(100, dentro / e.plazas * 100)}%`, background: lleno ? '#b87708' : color }} /></span>}
            {(porPagar > 0 || espera > 0) && <small>{[porPagar && `${porPagar} sin pagar`, espera && `${espera} en espera`].filter(Boolean).join(' · ')}</small>}</>}
        </div>
      </div>
      <div className={`${k.tarjetaPie} ${s.pie}`}>
        {inscripciones && <button type="button" className={ui.btnSec} aria-expanded={on} onClick={() => setAbierto(on ? null : e.id)}><Users size={16} aria-hidden />{suyas.length ? `Ver ${plural(suyas.length, 'inscripción', 'inscripciones')}` : 'Inscripciones'}<ChevronRight size={16} className={ls.giro} aria-hidden /></button>}
        <span className={k.fin}>
          {puedeEscribir && !pasado && e.publicado && <button type="button" className={ui.btnSec} disabled={g.enCurso === e.id}
            onClick={() => g.guardar('eventos', { id: e.id, inscripcion_abierta: !e.inscripcion_abierta }, e.inscripcion_abierta ? `Inscripción cerrada: ${e.titulo}.` : `Inscripción abierta: ${e.titulo}. Las familias ya pueden apuntarse.`)}>{e.inscripcion_abierta ? 'Cerrar inscripción' : 'Abrir inscripción'}</button>}
          {puedeEscribir && <button type="button" className={ls.botonIcono} onClick={() => editor.abrir('eventos', e as Fila)} aria-label={`Editar ${e.titulo}`}><Pencil size={16} aria-hidden /></button>}
        </span>
      </div>
      {on && <div className={s.lista}>
        {[...suyas].sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || (jugador[a.jugador_id]?.label ?? '').localeCompare(jugador[b.jugador_id]?.label ?? '', 'es')).map(i => {
          const j = jugador[i.jugador_id], [t, c] = ESTADO[i.estado];
          return <div key={i.id} className={s.inscrito}>
            <span className={ls.texto}><button type="button" onClick={() => editor.abrir('inscripciones', i as Fila, { escribir: puedeInscribir })}>{j?.label ?? 'Jugador'}</button><small>{j?.grupo ?? 'Sin equipo'}</small></span>
            <span className={s.obs}>{i.observaciones}</span>
            <span className={ls.pill} style={conColor(c)}>{t}</span>
            <span className={ls.acciones}>
              {i.estado === 'lista_espera' && !e.precio_centimos && puedeInscribir && !lleno && <button type="button" className={`${ui.btnSec} ${ui.small}`} disabled={g.enCurso === i.id} onClick={() => g.guardar('inscripciones', { id: i.id, estado: 'confirmada' }, `${j?.label ?? 'El jugador'} ya tiene plaza.`)}><Check size={15} aria-hidden />Dar plaza</button>}
              {i.estado === 'pendiente_pago' && verCobros && <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/cobros?tab=pendientes">Cobrar<ArrowRight size={14} aria-hidden /></Link>}
            </span>
          </div>;
        })}
        {!suyas.length && <p className={k.nota}>Todavía no se ha apuntado nadie.</p>}
        {puedeInscribir && !pasado && <button type="button" className={ui.btnSec} onClick={() => editor.abrir('inscripciones', null, { fijos: { evento_id: e.id }, titulo: 'Apuntar a un jugador' })}><Plus size={16} aria-hidden />Apuntar a un jugador</button>}
      </div>}
    </article>;
  };

  return <section className={ui.section} style={{ gap: 16 }} aria-label="Eventos">
    {eventos.length > 3 && <div className={ls.barra}><Buscador valor={buscar} cambiar={setBuscar} placeholder="Evento o lugar…" etiqueta="Buscar eventos" />
      {tipos.length > 1 && <Desplegable etiqueta="Tipo" valor={tipo} cambiar={setTipo} todos="Todos los tipos" opciones={tipos.map(t => [t, TIPO_EVENTO[t]?.[0] ?? t] as const)} />}</div>}
    {g.aviso}
    {proximos.length ? proximos.map(tarjeta) : <p className={ui.empty}>{q || tipo ? 'Ningún evento próximo coincide.' : 'No hay eventos a la vista.'}</p>}
    {antes.length > 0 && <div className={ui.section} style={{ gap: 16 }}>
      <button type="button" className={s.pasados} aria-expanded={pasados} onClick={() => setPasados(!pasados)}><ChevronRight size={18} className={ls.giro} aria-hidden />Ya han pasado<small>{plural(antes.length, 'evento', 'eventos')}</small></button>
      {pasados && antes.map(tarjeta)}
    </div>}
    {editor.dialogo}
  </section>;
}
