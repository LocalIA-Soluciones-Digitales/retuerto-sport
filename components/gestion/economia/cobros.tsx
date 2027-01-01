'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Check, ChevronRight, CircleCheck, Mail, MessageCircle, Pencil, Phone, Plus, Send, X } from 'lucide-react';
import { accion, guardarRecurso } from '@/lib/gestion/acciones';
import { categoriaDe, CATEGORIAS, type EquipoPanel } from '@/lib/gestion/categorias';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros, fecha, fechaCorta } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import { Avatar } from '../recurso';
import ui from '../ui.module.css';
import { conceptoBase, cuando, mesLargo, sumar, telefonoWhatsapp, urgenciaDe, type Urgencia } from './apuntes';
import estilos from './cobros.module.css';
import { colorOrigen, IconoOrigen } from './iconos';

export interface Cargo {
  id: string; concepto: string; familia_id: string; jugador_id: string | null; importe_centimos: number; vence: string | null;
  origen: string | null; origen_id: string | null; estado: 'pendiente' | 'pagado' | 'anulado'; metodo: string | null; pagado_at: string | null; [k: string]: unknown;
}
/** Nombre y equipo de cada jugador; nombre de cada familia. */
export interface Nombres { familias: Record<string, string>; jugadores: Record<string, { nombre: string; equipo: string }> }

const METODOS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['bizum', 'Bizum'], ['tarjeta', 'Tarjeta'], ['remesa', 'Remesa']] as const;
const METODO: Record<string, string> = { ...Object.fromEntries(METODOS), online: 'Online' };
const ORIGEN: Record<string, string> = { cuota: 'Cuota', loteria: 'Lotería', tienda: 'Tienda', evento: 'Evento', fisio: 'Fisio', otro: 'Otro' };
const URGENCIA: Record<Urgencia, { titulo: string; nota: string; color: string }> = {
  grave: { titulo: 'Más de 60 días de retraso', nota: 'Reclamar ya', color: '#c62828' },
  medio: { titulo: 'Entre 30 y 60 días de retraso', nota: 'Segundo aviso', color: '#d4592a' },
  leve: { titulo: 'Vencidos hace menos de 30 días', nota: 'Recordatorio', color: '#b87708' },
  aldia: { titulo: 'Al día', nota: 'Todavía en plazo', color: '#12803b' },
};
const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;
type Dialogo = { cargo: Cargo; modo: 'cobrar' | 'anular' };

/** Diálogo de cobrar o anular + mensaje de lo último hecho. */
function useCobro(nombres: Nombres) {
  const router = useRouter();
  const [abierto, setAbierto] = useState<Dialogo | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  return {
    abrir: (cargo: Cargo, modo: Dialogo['modo']) => { setHecho(null); setAbierto({ cargo, modo }); },
    aviso: hecho && <p className={`${ui.alert} ${ui.success}`} role="status">{hecho}</p>,
    dialogo: abierto && <DialogoCargo {...abierto} familia={nombres.familias[abierto.cargo.familia_id] ?? ''} cerrar={() => setAbierto(null)}
      hecho={m => { setAbierto(null); setHecho(m); router.refresh(); }} />,
  };
}

const PillOrigen = ({ origen }: { origen: string | null }) => <span className={ls.pill} style={conColor(colorOrigen(origen))}><IconoOrigen origen={origen} size={13} />{ORIGEN[origen ?? 'otro'] ?? 'Otro'}</span>;

const Acciones = ({ c, abrir }: { c: Cargo; abrir: (c: Cargo, m: Dialogo['modo']) => void }) => <span className={ls.acciones}>
  <button type="button" className={ui.btnSec} onClick={() => abrir(c, 'cobrar')}><Check size={16} aria-hidden /> Cobrar</button>
  <button type="button" className={ls.botonIcono} onClick={() => abrir(c, 'anular')} aria-label={`Anular ${c.concepto}`} title="Anular"><Ban size={16} aria-hidden /></button>
</span>;

/** Cargos pendientes por urgencia: cobrar (con forma de pago) o anular. */
export function Pendientes({ cargos, nombres, puedeEscribir }: { cargos: Cargo[]; nombres: Nombres; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todos' | 'vencidos' | 'aldia'>('todos');
  const [origen, setOrigen] = useState('');
  const [cerrados, setCerrados] = useState<Partial<Record<Urgencia, boolean>>>({});
  const [limites, setLimites] = useState<Partial<Record<Urgencia, number>>>({});
  const cobro = useCobro(nombres);
  const hoy = diaMadrid();
  const q = normal(buscar.trim());
  const jugador = (c: Cargo) => nombres.jugadores[c.jugador_id ?? ''];
  const base = cargos.filter(c => (!origen || c.origen === origen)
    && (!q || normal(`${c.concepto} ${nombres.familias[c.familia_id] ?? ''} ${jugador(c)?.nombre ?? ''} ${jugador(c)?.equipo ?? ''}`).includes(q)));
  const vencidos = base.filter(c => urgenciaDe(c.vence, hoy) !== 'aldia');
  const visibles = ver === 'todos' ? base : ver === 'vencidos' ? vencidos : base.filter(c => !vencidos.includes(c));
  const origenes = [...new Set(cargos.map(c => c.origen ?? 'otro'))];

  return <section className={ui.section} aria-label="Cargos pendientes">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Familia, jugador, equipo o concepto…" etiqueta="Buscar cargos" />
      <Segmento etiqueta="Estado" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Todos', n: base.length }, { valor: 'vencidos', texto: 'Vencidos', n: vencidos.length, tono: vencidos.length ? 'critico' : undefined }, { valor: 'aldia', texto: 'Al día', n: base.length - vencidos.length }]} />
      {origenes.length > 1 && <Desplegable etiqueta="De qué es el cargo" valor={origen} cambiar={setOrigen} todos="Todos los tipos" opciones={origenes.map(o => [o, ORIGEN[o] ?? o] as const)} />}
      <span className={`${ls.fin} ${ls.resumen}`}>{n(visibles.length, 'cargo', 'cargos')} · <b>{euros(sumar(visibles))}</b></span>
    </div>
    {cobro.aviso}
    {!visibles.length ? <p className={ui.empty}>{cargos.length ? 'Nada coincide con la búsqueda.' : 'No hay nada pendiente de cobro.'}</p> : <div className={ls.grupos}>
      {(Object.keys(URGENCIA) as Urgencia[]).map(u => {
        const l = visibles.filter(c => urgenciaDe(c.vence, hoy) === u).sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999'));
        if (!l.length) return null;
        const g = URGENCIA[u], limite = limites[u] ?? 12, abierto = !(cerrados[u] ?? (u === 'aldia' && !q && ver === 'todos' && vencidos.length > 0));
        return <section key={u} className={ls.grupo} style={conColor(g.color)}>
          <button type="button" className={ls.grupoCab} aria-expanded={abierto} onClick={() => setCerrados(v => ({ ...v, [u]: abierto }))}>
            <ChevronRight size={18} className={ls.giro} aria-hidden /><strong>{g.titulo}</strong><small>{g.nota} · {n(l.length, 'cargo', 'cargos')} de {n(new Set(l.map(c => c.familia_id)).size, 'familia', 'familias')}</small><span className={estilos.total}>{euros(sumar(l))}</span>
          </button>
          {abierto && <><ul className={ls.filas}>{l.slice(0, limite).map(c => <li key={c.id} className={`${ls.fila} ${estilos.pendiente}`} data-acciones={puedeEscribir || undefined}>
            <span className={ls.quien}><Avatar nombre={(nombres.familias[c.familia_id] ?? '—').replace(/^Familia /, '')} /><span className={ls.texto}><strong>{nombres.familias[c.familia_id] ?? '—'}</strong><small>{jugador(c) ? `${jugador(c)!.nombre}${jugador(c)!.equipo ? ` · ${jugador(c)!.equipo}` : ''}` : 'Cargo de la familia'}</small></span></span>
            <span className={estilos.concepto}><span>{c.concepto}</span><PillOrigen origen={c.origen} /></span>
            <span className={estilos.vence}><b>{cuando(c.vence, hoy)}</b>{c.vence && <small>{fecha(c.vence)}</small>}</span>
            <span className={ls.importe}>{euros(c.importe_centimos)}</span>
            {puedeEscribir && <Acciones c={c} abrir={cobro.abrir} />}
          </li>)}</ul>
          {l.length > limite && <button type="button" className={ls.mostrar} onClick={() => setLimites(v => ({ ...v, [u]: limite + 30 }))}>Mostrar {Math.min(30, l.length - limite)} más (quedan {l.length - limite})</button>}</>}
        </section>;
      })}
    </div>}
    {cobro.dialogo}
  </section>;
}

export interface DeudaFamilia {
  familia_id: string; familia: string; telefono: string | null; email: string | null;
  pendiente_centimos: number; cargos: number; vencido_centimos: number; mas_antiguo: string | null;
}

/** Texto del recordatorio: lo envía la persona desde su WhatsApp o su correo, aquí solo se deja escrito. */
const recordatorio = (f: DeudaFamilia, cargos: Cargo[], hoy: string) => [
  `Hola, ${f.familia}:`, '',
  `Os escribimos del Retuerto Sport. Tenéis pendiente de pago ${euros(f.pendiente_centimos)}:`,
  ...cargos.map(c => `- ${c.concepto}: ${euros(c.importe_centimos)}${c.vence ? ` (${c.vence < hoy ? 'venció' : 'vence'} el ${fecha(c.vence)})` : ''}`), '',
  'Si ya lo habéis pagado o necesitáis otro plazo, decídnoslo. ¡Gracias!',
].join('\n');

/** Deuda por familia, con contacto, recordatorio escrito y detalle de sus cargos. */
export function PorFamilia({ familias, cargos, nombres, puedeEscribir }: { familias: DeudaFamilia[]; cargos: Cargo[]; nombres: Nombres; puedeEscribir: boolean }) {
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todas' | 'vencidas' | 'aldia'>('todas');
  const [orden, setOrden] = useState('vencido');
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({});
  const [limite, setLimite] = useState(30);
  const cobro = useCobro(nombres);
  const hoy = diaMadrid();
  const q = normal(buscar.trim());
  const de = (id: string) => cargos.filter(c => c.familia_id === id).sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999'));
  const base = familias.filter(f => !q || normal(`${f.familia} ${f.telefono ?? ''} ${f.email ?? ''} ${de(f.familia_id).map(c => nombres.jugadores[c.jugador_id ?? '']?.nombre ?? '').join(' ')}`).includes(q));
  const conVencido = base.filter(f => f.vencido_centimos > 0);
  const lista = (ver === 'todas' ? [...base] : ver === 'vencidas' ? [...conVencido] : base.filter(f => !f.vencido_centimos)).sort((a, b) =>
    orden === 'nombre' ? a.familia.localeCompare(b.familia, 'es') : orden === 'pendiente' ? b.pendiente_centimos - a.pendiente_centimos
      : orden === 'antiguo' ? (a.mas_antiguo ?? '9999').localeCompare(b.mas_antiguo ?? '9999') : b.vencido_centimos - a.vencido_centimos || b.pendiente_centimos - a.pendiente_centimos);
  const maximo = Math.max(1, ...familias.map(f => f.pendiente_centimos));

  if (!familias.length) return <p className={ui.empty}>Ninguna familia tiene cargos pendientes.</p>;
  return <section className={ui.section} aria-label="Deuda por familia">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={v => { setBuscar(v); setLimite(30); }} placeholder="Familia, jugador, teléfono o email…" etiqueta="Buscar familias" />
      <Segmento etiqueta="Qué familias" valor={ver} cambiar={v => { setVer(v); setLimite(30); }} opciones={[{ valor: 'todas', texto: 'Todas', n: base.length }, { valor: 'vencidas', texto: 'Con retraso', n: conVencido.length, tono: conVencido.length ? 'critico' : undefined }, { valor: 'aldia', texto: 'En plazo', n: base.length - conVencido.length }]} />
      <span className={`${ls.fin} ${ls.resumen}`}><span>Deben <b>{euros(lista.reduce((t, f) => t + f.pendiente_centimos, 0))}</b></span>
        <Desplegable etiqueta="Ordenar" valor={orden} cambiar={setOrden} opciones={[['vencido', 'Más vencido primero'], ['pendiente', 'Más deuda primero'], ['antiguo', 'Más antiguo primero'], ['nombre', 'Por nombre']]} /></span>
    </div>
    {cobro.aviso}
    {!lista.length ? <p className={ui.empty}>Ninguna familia coincide.</p> : <div className={estilos.familias}>
      {lista.slice(0, limite).map(f => {
        const suyos = de(f.familia_id), abierta = !!abiertas[f.familia_id], wa = telefonoWhatsapp(f.telefono), texto = encodeURIComponent(recordatorio(f, suyos, hoy));
        const u = urgenciaDe(f.mas_antiguo, hoy), aldia = f.pendiente_centimos - f.vencido_centimos;
        return <article key={f.familia_id} className={estilos.familia} style={conColor(URGENCIA[u].color)}>
          <div className={estilos.familiaFila}>
            <button type="button" className={estilos.familiaNombre} aria-expanded={abierta} onClick={() => setAbiertas(v => ({ ...v, [f.familia_id]: !abierta }))}>
              <ChevronRight size={17} className={ls.giro} aria-hidden /><Avatar nombre={f.familia.replace(/^Familia /, '')} />
              <span className={ls.texto}><strong>{f.familia}</strong><small>{n(f.cargos, 'cargo', 'cargos')} · {cuando(f.mas_antiguo, hoy).toLocaleLowerCase('es')}</small></span>
            </button>
            <p className={estilos.contacto}>
              {f.telefono && <a href={`tel:${f.telefono.replace(/\s/g, '')}`} aria-label={`Llamar a ${f.familia}`}><Phone size={14} aria-hidden />{f.telefono}</a>}
              {f.email && <a href={`mailto:${f.email}`} aria-label={`Escribir a ${f.familia}`} title={f.email}><Mail size={14} aria-hidden /><span>{f.email}</span></a>}
              {!f.telefono && !f.email && <span>Sin contacto</span>}
            </p>
            <div className={estilos.deuda}>
              <p><strong>{euros(f.pendiente_centimos)}</strong>{f.vencido_centimos > 0 ? <small data-vencido>{aldia > 0 ? `${euros(f.vencido_centimos)} vencido` : 'todo vencido'}</small> : <small>en plazo</small>}</p>
              <span className={ls.pista}><i style={{ width: `${(f.vencido_centimos / maximo) * 100}%`, background: '#c62828' }} /><i style={{ width: `${(aldia / maximo) * 100}%`, background: '#12803b' }} /></span>
            </div>
            <span className={estilos.avisar}>
              {wa && <a className={estilos.whatsapp} href={`https://wa.me/${wa}?text=${texto}`} target="_blank" rel="noreferrer" title="Abrir WhatsApp con el recordatorio escrito"><MessageCircle size={16} aria-hidden /> Recordar</a>}
              {f.email && <a className={ls.botonIcono} href={`mailto:${f.email}?subject=${encodeURIComponent('Pago pendiente · Retuerto Sport')}&body=${texto}`} aria-label={`Recordatorio por correo a ${f.familia}`} title="Correo con el recordatorio escrito"><Mail size={16} aria-hidden /></a>}
            </span>
          </div>
          {abierta && <ul className={estilos.detalle}>{suyos.map(c => { const j = nombres.jugadores[c.jugador_id ?? '']; return <li key={c.id}>
            <span className={ls.texto}><strong>{c.concepto}</strong><small>{j ? `${j.nombre}${j.equipo ? ` · ${j.equipo}` : ''}` : 'Cargo de la familia'}</small></span>
            <span className={estilos.vence} style={conColor(URGENCIA[urgenciaDe(c.vence, hoy)].color)}><b>{cuando(c.vence, hoy)}</b></span>
            <span className={ls.importe}>{euros(c.importe_centimos)}</span>
            {puedeEscribir && <Acciones c={c} abrir={cobro.abrir} />}
          </li>; })}</ul>}
        </article>;
      })}
      {lista.length > limite && <button type="button" className={ui.btnSec} onClick={() => setLimite(v => v + 30)}>Mostrar más (quedan {lista.length - limite})</button>}
    </div>}
    {cobro.dialogo}
  </section>;
}

function DialogoCargo({ cargo, modo, familia, cerrar, hecho }: { cargo: Cargo; modo: 'cobrar' | 'anular'; familia: string; cerrar: () => void; hecho: (m: string) => void }) {
  const [metodo, setMetodo] = useState<string>('efectivo');
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cerrar]);

  const confirmar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    iniciar(async () => {
      const datos = modo === 'cobrar'
        ? { id: cargo.id, estado: 'pagado', metodo, pagado_at: new Date().toISOString() }
        : { id: cargo.id, estado: 'anulado' };
      const res = await guardarRecurso('cargos', datos);
      if (!res.ok) { setError(res.error ?? 'No se pudo guardar.'); return; }
      hecho(modo === 'cobrar' ? `Cobrado: ${cargo.concepto} (${euros(cargo.importe_centimos)}). Se ha apuntado en contabilidad.` : `Anulado: ${cargo.concepto}.`);
    });
  };
  const titulo = modo === 'cobrar' ? 'Registrar cobro' : 'Anular cargo';
  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={confirmar}>
      <div className={ui.drawerHead}><h2>{titulo}</h2><button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button></div>
      <div className={ui.drawerBody}>
        <div className={ui.cardFlat}>
          <p className={ui.strong} style={{ margin: 0 }}>{cargo.concepto}</p>
          <p className={ui.muted} style={{ margin: '4px 0 0' }}>{familia}{cargo.vence ? ` · vence ${fechaCorta(cargo.vence)}` : ''}</p>
          <p className={ui.kpiValue} style={{ margin: '8px 0 0' }}>{euros(cargo.importe_centimos)}</p>
        </div>
        {modo === 'cobrar' ? <fieldset className={ui.field} style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className={ui.label}>Forma de pago</legend>
          <div className={ui.chips} role="radiogroup">
            {METODOS.map(([v, l]) => <label key={v} className={ui.chip} data-on={metodo === v || undefined}>
              <input type="radio" name="metodo" value={v} checked={metodo === v} onChange={() => setMetodo(v)} className="sr-only" />{l}
            </label>)}
          </div>
          <p className={ui.help}>Se marcará como pagado hoy y se creará el ingreso en contabilidad.</p>
        </fieldset> : <p>El cargo dejará de contar como pendiente. No se borra: queda en el historial como anulado.</p>}
        {error && <p className={ui.alert} role="alert">{error}</p>}
      </div>
      <div className={ui.drawerFoot}>
        <button type="button" className={ui.btnSec} onClick={cerrar}>Cancelar</button>
        <button type="submit" className={modo === 'cobrar' ? ui.btn : ui.btnDanger} disabled={pendiente}>{pendiente ? 'Guardando…' : modo === 'cobrar' ? 'Marcar como cobrado' : 'Anular cargo'}</button>
      </div>
    </form>
  </div>;
}

export interface ConceptoCuota { id: string; nombre: string; temporada: string; importe_centimos: number; aplica: string; vence: string | null; activo: boolean; equipo_ids: string[] | null; [k: string]: unknown }

/** Reparto de unos cargos: cobrado, en plazo y vencido. */
const reparto = (l: Cargo[], hoy: string) => {
  const vivos = l.filter(c => c.estado !== 'anulado'), pend = vivos.filter(c => c.estado === 'pendiente'), venc = pend.filter(c => c.vence && c.vence < hoy);
  return { total: sumar(vivos), cobrado: sumar(vivos.filter(c => c.estado === 'pagado')), vencido: sumar(venc), plazo: sumar(pend) - sumar(venc), vivos: vivos.length, pagados: vivos.length - pend.length, nVencidos: venc.length, pendientes: pend.length };
};
const Progreso = ({ r }: { r: ReturnType<typeof reparto> }) => <span className={ls.pista} role="img" aria-label={`Cobrado ${euros(r.cobrado)}, en plazo ${euros(r.plazo)}, vencido ${euros(r.vencido)}`}>
  <i style={{ flexGrow: r.cobrado, background: '#12803b' }} /><i style={{ flexGrow: r.plazo, background: '#d9a53a' }} /><i style={{ flexGrow: r.vencido, background: '#c62828' }} /></span>;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Cuotas de la temporada: cuánto se ha cobrado de cada una, por equipos, y emitirla a quien falte. */
export function Cuotas({ conceptos, cargos, nombres, equipos, opciones, puedeEscribir, puedeEmitir }: {
  conceptos: ConceptoCuota[]; cargos: Cargo[]; nombres: Nombres; equipos: EquipoPanel[]; opciones: Opciones; puedeEscribir: boolean; puedeEmitir: boolean;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState<Record<string, { ok: boolean; texto: string }>>({});
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<ConceptoCuota | 'nueva' | null>(null);
  const [, iniciar] = useTransition();
  const hoy = diaMadrid();
  const aQuien = (c: ConceptoCuota) => c.aplica === 'familia_socia' ? 'Cada familia socia' : c.equipo_ids?.length
    ? c.equipo_ids.map(id => equipos.find(e => e.id === id)?.nombre).filter(Boolean).join(', ') : 'Cada jugador';

  const emitir = (c: ConceptoCuota) => {
    const quien = c.aplica === 'familia_socia' ? 'todas las familias socias' : c.equipo_ids?.length ? `los jugadores de ${aQuien(c)}` : 'todos los jugadores';
    if (!window.confirm(`¿Emitir «${c.nombre}» (${euros(c.importe_centimos)}) a ${quien}? A quien ya la tenga no se le vuelve a cobrar.`)) return;
    setEnCurso(c.id);
    iniciar(async () => {
      const res = await accion<{ creados: number }>('retuerto_cuotas_emitir', { p_concepto_id: c.id });
      setEnCurso(null);
      const creados = res.data?.creados ?? 0;
      setEstado(s => ({ ...s, [c.id]: res.ok
        ? { ok: true, texto: creados === 0 ? 'No se ha creado ningún cargo: todos la tenían ya.' : `${n(creados, 'cargo creado', 'cargos creados')}.` }
        : { ok: false, texto: res.error ?? 'No se pudo emitir.' } }));
      if (res.ok) router.refresh();
    });
  };
  const ordenadas = [...conceptos].sort((a, b) => Number(b.activo) - Number(a.activo) || b.temporada.localeCompare(a.temporada) || (a.vence ?? '9999').localeCompare(b.vence ?? '9999'));

  return <section className={ui.section} aria-label="Cuotas">
    <div className={ls.barra}>
      <p className={estilos.leyenda}><span><i style={{ background: '#12803b' }} />Cobrado</span><span><i style={{ background: '#d9a53a' }} />En plazo</span><span><i style={{ background: '#c62828' }} />Vencido</span></p>
      {puedeEscribir && <div className={ls.fin}><button type="button" className={ui.btn} onClick={() => setEdicion('nueva')}><Plus size={16} aria-hidden /> Añadir cuota</button></div>}
    </div>
    {!ordenadas.length ? <p className={ui.empty}>No hay cuotas. Añade una y luego emítela a los jugadores.</p> : <ul className={estilos.cuotas}>{ordenadas.map(c => {
      const suyos = cargos.filter(x => x.origen === 'cuota' && x.origen_id === c.id), r = reparto(suyos, hoy);
      const grupos = new Map<string, Cargo[]>();
      for (const x of suyos) { const e = nombres.jugadores[x.jugador_id ?? '']?.equipo; if (e) grupos.set(e, [...(grupos.get(e) ?? []), x]); }
      const orden = (nombre: string) => { const e = equipos.find(x => x.nombre === nombre); return e ? CATEGORIAS.findIndex(k => k.id === categoriaDe(e.categoria).id) * 1000 + Number(e.orden ?? 0) : 1e6; };
      const porEquipo = [...grupos].sort((a, b) => orden(a[0]) - orden(b[0]) || a[0].localeCompare(b[0], 'es'));
      return <li key={c.id} className={estilos.cuota} data-inactiva={!c.activo || undefined}>
        <header><div><h3>{c.nombre}</h3><p>{aQuien(c)} · {c.temporada}{c.vence && ` · vence el ${fecha(c.vence)}`}{!c.activo && ' · inactiva'}</p></div><strong>{euros(c.importe_centimos)}</strong></header>
        {r.vivos > 0 ? <div className={estilos.cuotaCuerpo}>
          <p className={estilos.cobrado}><b>{pct(r.cobrado, r.total)} %</b><span>cobrado<br />{n(r.pagados, 'pago', 'pagos')} de {r.vivos}</span></p>
          <Progreso r={r} />
          <dl><div><dt>Cobrado</dt><dd className={ls.mas}>{euros(r.cobrado)}</dd></div><div><dt>En plazo</dt><dd>{euros(r.plazo)}</dd></div><div><dt>Vencido</dt><dd className={r.vencido ? ls.menos : undefined}>{euros(r.vencido)}</dd></div></dl>
          {porEquipo.length > 1 && <details><summary><ChevronRight size={16} className={ls.giro} aria-hidden />Cómo va cada equipo</summary><ul>{porEquipo.map(([nombre, l]) => {
            const e = reparto(l, hoy);
            return <li key={nombre} style={conColor(categoriaDe(equipos.find(x => x.nombre === nombre)?.categoria).color)}><span>{nombre}</span><Progreso r={e} /><small>{e.pagados}/{e.vivos}</small></li>;
          })}</ul></details>}
        </div> : <p className={estilos.sinEmitir}>Todavía no se ha emitido a nadie.</p>}
        {estado[c.id] && <p className={`${ui.alert} ${estado[c.id]!.ok ? ui.success : ui.error}`} role="status">{estado[c.id]!.texto}</p>}
        {(puedeEmitir || puedeEscribir) && <footer>
          {puedeEmitir && c.activo && <button type="button" className={r.vivos ? ui.btnSec : ui.btn} onClick={() => emitir(c)} disabled={enCurso !== null}><Send size={16} aria-hidden /> {enCurso === c.id ? 'Emitiendo…' : r.vivos ? 'Emitir a quien falte' : 'Emitir a todos'}</button>}
          {puedeEscribir && <button type="button" className={ui.btnGhost} onClick={() => setEdicion(c)}><Pencil size={15} aria-hidden /> Editar</button>}
        </footer>}
      </li>;
    })}</ul>}
    {edicion && <Formulario recurso={RECURSOS.cuotas_conceptos} fila={edicion === 'nueva' ? null : edicion} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
  </section>;
}

const ESTADO = { pagado: { texto: 'Pagado', color: '#12803b' }, pendiente: { texto: 'En plazo', color: '#b87708' }, vencido: { texto: 'Vencido', color: '#c62828' }, anulado: { texto: 'Anulado', color: '#64748b' } } as const;
type Estado = keyof typeof ESTADO;

/** Historial completo de cargos, agrupado por concepto o por mes de vencimiento. */
export function TodosLosCargos({ cargos, nombres, opciones, puedeEscribir }: { cargos: Cargo[]; nombres: Nombres; opciones: Opciones; puedeEscribir: boolean }) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState<'todos' | Estado>('todos');
  const [origen, setOrigen] = useState('');
  const [metodo, setMetodo] = useState('');
  const [por, setPor] = useState<'concepto' | 'mes'>('concepto');
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [limites, setLimites] = useState<Record<string, number>>({});
  const [edicion, setEdicion] = useState<Cargo | 'nuevo' | null>(null);
  const hoy = diaMadrid();
  const q = normal(buscar.trim());
  const estadoDe = (c: Cargo): Estado => c.estado === 'pendiente' && c.vence && c.vence < hoy ? 'vencido' : c.estado;
  const base = cargos.filter(c => (!origen || c.origen === origen) && (!metodo || c.metodo === metodo)
    && (!q || normal(`${c.concepto} ${nombres.familias[c.familia_id] ?? ''} ${nombres.jugadores[c.jugador_id ?? '']?.nombre ?? ''} ${nombres.jugadores[c.jugador_id ?? '']?.equipo ?? ''}`).includes(q)));
  const lista = base.filter(c => ver === 'todos' || estadoDe(c) === ver);
  const cuantos = (e: Estado) => base.filter(c => estadoDe(c) === e).length;
  const mapa = new Map<string, Cargo[]>();
  for (const c of lista) { const k = por === 'mes' ? c.vence?.slice(0, 7) ?? 'sin' : conceptoBase(c.concepto); mapa.set(k, [...(mapa.get(k) ?? []), c]); }
  const grupos = [...mapa].sort((a, b) => por === 'mes' ? b[0].localeCompare(a[0]) : sumar(b[1]) - sumar(a[1]));
  const origenes = [...new Set(cargos.map(c => c.origen ?? 'otro'))], metodos = [...new Set(cargos.flatMap(c => c.metodo ?? []))];

  return <section className={ui.section} aria-label="Todos los cargos">
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Familia, jugador o concepto…" etiqueta="Buscar cargos" />
      <Segmento etiqueta="Estado" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Todos', n: base.length },
        ...(Object.keys(ESTADO) as Estado[]).filter(e => cuantos(e) || ver === e).map(e => ({ valor: e, texto: { pagado: 'Pagados', pendiente: 'En plazo', vencido: 'Vencidos', anulado: 'Anulados' }[e], n: cuantos(e), tono: e === 'vencido' ? 'critico' as const : undefined }))]} />
      {origenes.length > 1 && <Desplegable etiqueta="De qué es el cargo" valor={origen} cambiar={setOrigen} todos="Todos los tipos" opciones={origenes.map(o => [o, ORIGEN[o] ?? o] as const)} />}
      {metodos.length > 1 && <Desplegable etiqueta="Forma de pago" valor={metodo} cambiar={setMetodo} todos="Cualquier pago" opciones={metodos.map(m => [m, METODO[m] ?? m] as const)} />}
      <div className={ls.fin}><Desplegable etiqueta="Agrupar" valor={por} cambiar={v => setPor(v as 'concepto' | 'mes')} opciones={[['concepto', 'Por concepto'], ['mes', 'Por mes de vencimiento']]} />
        {puedeEscribir && <button type="button" className={ui.btn} onClick={() => setEdicion('nuevo')}><Plus size={16} aria-hidden /> Añadir cargo</button>}</div>
    </div>
    {!grupos.length ? <p className={ui.empty}>{cargos.length ? 'Ningún cargo coincide con los filtros.' : 'Todavía no hay cargos.'}</p> : <div className={ls.grupos}>{grupos.map(([k, l]) => {
      const r = reparto(l, hoy), abierto = abiertos[k] ?? (!!q || grupos.length === 1), limite = limites[k] ?? 20, o = l[0]!.origen;
      return <section key={k} className={ls.grupo} style={conColor(por === 'mes' ? '#64748b' : colorOrigen(o))}>
        <button type="button" className={`${ls.grupoCab} ${estilos.cargosCab}`} aria-expanded={abierto} onClick={() => setAbiertos(v => ({ ...v, [k]: !abierto }))}>
          <ChevronRight size={18} className={ls.giro} aria-hidden />
          {por === 'concepto' && <span className={ls.icono}><IconoOrigen origen={o} /></span>}
          <span className={ls.texto}><strong className={estilos.grupoNombre}>{por === 'mes' ? (k === 'sin' ? 'Sin fecha de vencimiento' : mesLargo(k)) : k}</strong><small>{n(l.length, 'cargo', 'cargos')}{r.vivos > 0 && ` · ${n(r.pagados, 'pagado', 'pagados')}`}{r.nVencidos > 0 && ` · ${n(r.nVencidos, 'vencido', 'vencidos')}`}</small></span>
          <span className={estilos.cargosBarra}><Progreso r={r} /><small>{pct(r.cobrado, r.total)} % cobrado</small></span>
          <span className={ls.importe}>{euros(r.total)}{r.total !== r.cobrado && <small>faltan {euros(r.total - r.cobrado)}</small>}</span>
        </button>
        {abierto && <><ul className={ls.filas}>{[...l].sort((a, b) => (nombres.familias[a.familia_id] ?? '').localeCompare(nombres.familias[b.familia_id] ?? '', 'es')).slice(0, limite).map(c => {
          const e = estadoDe(c), j = nombres.jugadores[c.jugador_id ?? ''];
          return <li key={c.id} className={`${ls.fila} ${estilos.cargo}`} data-click data-anulado={e === 'anulado' || undefined} onClick={() => setEdicion(c)}>
            <span className={ls.quien}><Avatar nombre={(j?.nombre ?? nombres.familias[c.familia_id] ?? '—').replace(/^Familia /, '')} /><span className={ls.texto}><button type="button" onClick={ev => { ev.stopPropagation(); setEdicion(c); }}>{j?.nombre ?? nombres.familias[c.familia_id] ?? '—'}</button><small>{[j ? nombres.familias[c.familia_id] : null, j?.equipo].filter(Boolean).join(' · ') || 'Cargo de la familia'}</small></span></span>
            {por === 'mes' ? <span className={estilos.concepto}><span>{c.concepto}</span></span> : <span className={ls.dato}>{c.concepto.slice(k.length).replace(/^ · /, '').replace(j?.nombre.split(' ')[0] ?? '\0', '').trim()}</span>}
            <span className={ls.pill} style={conColor(ESTADO[e].color)}>{e === 'pagado' && <CircleCheck size={13} aria-hidden />}{ESTADO[e].texto}</span>
            <span className={ls.dato}>{c.estado === 'pagado' ? `${METODO[c.metodo ?? ''] ?? ''} · ${fechaCorta(c.pagado_at)}` : c.estado === 'anulado' ? '' : cuando(c.vence, hoy)}</span>
            <span className={ls.importe}>{euros(c.importe_centimos)}</span>
          </li>;
        })}</ul>
        {l.length > limite && <button type="button" className={ls.mostrar} onClick={() => setLimites(v => ({ ...v, [k]: limite + 50 }))}>Mostrar {Math.min(50, l.length - limite)} más (quedan {l.length - limite})</button>}</>}
      </section>;
    })}</div>}
    {edicion && <Formulario recurso={RECURSOS.cargos} fila={edicion === 'nuevo' ? null : edicion} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
  </section>;
}
