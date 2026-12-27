'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Search, Send, X } from 'lucide-react';
import { accion, guardarRecurso } from '@/lib/gestion/acciones';
import { diaMadrid, euros, fechaCorta } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import estilos from './cobros.module.css';

export interface CargoPendiente {
  id: string; concepto: string; familia_id: string; jugador_id: string | null; importe_centimos: number;
  vence: string | null; origen: string | null;
}

const METODOS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['bizum', 'Bizum'], ['tarjeta', 'Tarjeta'], ['remesa', 'Remesa']] as const;
const ORIGEN: Record<string, string> = { cuota: 'Cuota', loteria: 'Lotería', tienda: 'Tienda', evento: 'Evento', fisio: 'Fisio', otro: 'Otro' };

/** Cargos pendientes: cobrar (con forma de pago) o anular. */
export function Pendientes({ cargos, familias, jugadores, puedeEscribir }: {
  cargos: CargoPendiente[]; familias: Record<string, string>; jugadores: Record<string, string>; puedeEscribir: boolean;
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [soloVencidos, setSoloVencidos] = useState(false);
  const [abierto, setAbierto] = useState<{ cargo: CargoPendiente; modo: 'cobrar' | 'anular' } | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [limite, setLimite] = useState(50);
  const hoy = diaMadrid();

  const visibles = useMemo(() => {
    const q = buscar.trim().toLocaleLowerCase('es');
    return cargos.filter(c => (!soloVencidos || (c.vence && c.vence < hoy))
      && (!q || `${c.concepto} ${familias[c.familia_id] ?? ''} ${c.jugador_id ? jugadores[c.jugador_id] ?? '' : ''}`.toLocaleLowerCase('es').includes(q)));
  }, [cargos, buscar, soloVencidos, familias, jugadores, hoy]);
  const total = visibles.reduce((s, c) => s + c.importe_centimos, 0);
  const vencidos = cargos.filter(c => c.vence && c.vence < hoy).length;

  return <section className={ui.section}>
    <div className={ui.toolbar}>
      <label className={ui.search}>
        <Search size={16} aria-hidden />
        <input className={ui.input} type="search" placeholder="Buscar familia, jugador o concepto" aria-label="Buscar cargos" value={buscar} onChange={e => { setBuscar(e.target.value); setLimite(50); }} />
      </label>
      {vencidos > 0 && <label className={ui.check}><input type="checkbox" checked={soloVencidos} onChange={e => { setSoloVencidos(e.target.checked); setLimite(50); }} /> Solo vencidos ({vencidos})</label>}
      <span className={ui.small} style={{ marginLeft: 'auto' }}>{visibles.length} cargos · <strong>{euros(total)}</strong></span>
    </div>
    {hecho && <p className={`${ui.alert} ${ui.success}`} role="status">{hecho}</p>}
    {visibles.length === 0 ? <p className={ui.empty}>{cargos.length ? 'Nada coincide con la búsqueda.' : 'No hay nada pendiente de cobro.'}</p> :
      <div className={ui.tableWrap}><table className={`${ui.table} ${estilos.tabla}`} data-movil="propio">
        <thead><tr><th scope="col">Familia</th><th scope="col">Concepto</th><th scope="col">Vence</th><th scope="col" className={ui.num}>Importe</th>{puedeEscribir && <th scope="col"><span className="sr-only">Acciones</span></th>}</tr></thead>
        <tbody>{visibles.slice(0, limite).map(c => {
          const vencido = !!c.vence && c.vence < hoy;
          return <tr key={c.id}>
            <td><span className={ui.strong}>{familias[c.familia_id] ?? '—'}</span>{c.jugador_id && jugadores[c.jugador_id] && <><br /><span className={ui.muted}>{jugadores[c.jugador_id]}</span></>}</td>
            <td>{c.concepto}{c.origen && c.origen !== 'otro' && <> <span className={`${ui.badge} ${ui.neutro}`}>{ORIGEN[c.origen] ?? c.origen}</span></>}</td>
            <td className={ui.nowrap}>{c.vence ? <span className={vencido ? `${ui.badge} ${ui.error}` : undefined}>{vencido ? 'Vencido ' : ''}{fechaCorta(c.vence)}</span> : '—'}</td>
            <td className={`${ui.num} ${ui.strong}`}>{euros(c.importe_centimos)}</td>
            {puedeEscribir && <td className={ui.nowrap} style={{ textAlign: 'right' }}>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => { setHecho(null); setAbierto({ cargo: c, modo: 'cobrar' }); }}><Check size={15} aria-hidden /> Cobrar</button>{' '}
              <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={() => { setHecho(null); setAbierto({ cargo: c, modo: 'anular' }); }}>Anular</button>
            </td>}
          </tr>;
        })}</tbody>
      </table></div>}
    {visibles.length > limite && <button type="button" className={`${ui.btnSec} ${ui.more}`} onClick={() => setLimite(l => l + 50)}>
      Mostrar {Math.min(50, visibles.length - limite)} más <span className={ui.count}>(quedan {visibles.length - limite})</span>
    </button>}
    {abierto && <DialogoCargo {...abierto} familia={familias[abierto.cargo.familia_id] ?? ''} cerrar={() => setAbierto(null)}
      hecho={m => { setAbierto(null); setHecho(m); router.refresh(); }} />}
  </section>;
}

function DialogoCargo({ cargo, modo, familia, cerrar, hecho }: { cargo: CargoPendiente; modo: 'cobrar' | 'anular'; familia: string; cerrar: () => void; hecho: (m: string) => void }) {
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

export interface ConceptoCuota { id: string; nombre: string; temporada: string; importe_centimos: number; aplica: string; vence: string | null }

/** Emite una cuota a todos los jugadores (o familias socias) que aún no la tengan. */
export function EmitirCuotas({ conceptos }: { conceptos: ConceptoCuota[] }) {
  const router = useRouter();
  const [estado, setEstado] = useState<Record<string, { ok: boolean; texto: string }>>({});
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  const emitir = (c: ConceptoCuota) => {
    if (!window.confirm(`¿Emitir «${c.nombre}» (${euros(c.importe_centimos)}) a ${c.aplica === 'familia_socia' ? 'todas las familias socias' : 'todos los jugadores'}? A quien ya la tenga no se le vuelve a cobrar.`)) return;
    setEnCurso(c.id);
    iniciar(async () => {
      const res = await accion<{ creados: number }>('retuerto_cuotas_emitir', { p_concepto_id: c.id });
      setEnCurso(null);
      const n = res.data?.creados ?? 0;
      setEstado(s => ({ ...s, [c.id]: res.ok
        ? { ok: true, texto: n === 0 ? 'No se ha creado ningún cargo: todos la tenían ya.' : `${n} ${n === 1 ? 'cargo creado' : 'cargos creados'}.` }
        : { ok: false, texto: res.error ?? 'No se pudo emitir.' } }));
      if (res.ok) router.refresh();
    });
  };

  if (!conceptos.length) return <p className={ui.empty}>No hay cuotas activas. Crea una abajo y vuelve aquí para emitirla.</p>;
  return <ul className={ui.list}>{conceptos.map(c => <li key={c.id} className={ui.listItem} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
    <div style={{ flex: '1 1 220px' }}>
      <p className={ui.listTitle}>{c.nombre}</p>
      <p className={ui.listMeta}>{euros(c.importe_centimos)} · {c.aplica === 'familia_socia' ? 'cada familia socia' : 'cada jugador'} · {c.temporada}{c.vence ? ` · vence ${fechaCorta(c.vence)}` : ''}</p>
      {estado[c.id] && <p className={`${ui.small} ${estado[c.id]!.ok ? '' : ui.error}`} role="status" style={{ margin: '4px 0 0' }}>{estado[c.id]!.texto}</p>}
    </div>
    <button type="button" className={ui.btnSec} onClick={() => emitir(c)} disabled={enCurso !== null}><Send size={16} aria-hidden /> {enCurso === c.id ? 'Emitiendo…' : 'Emitir a todos'}</button>
  </li>)}</ul>;
}
