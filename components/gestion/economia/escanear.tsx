'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, FileText, LoaderCircle, ScanLine, TriangleAlert } from 'lucide-react';
import { agrupar, partirFoto, separar, unir, type Documento, type Hoja } from '@/lib/albaranes/agrupar';
import { aApunte, CLUB, memoriaProveedores, type Borrador } from '@/lib/albaranes/apunte';
import { guardarRecurso } from '@/lib/gestion/acciones';
import type { Opciones } from '@/lib/gestion/datos';
import { euros } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { Formulario } from '../formulario';
import ui from '../ui.module.css';
import { Ventana } from '../ventana';
import type { Apunte } from './apuntes';
import s from './escanear.module.css';
import type { CategoriaFila } from './movimientos';

interface Archivo { nombre: string; url: string; foto: boolean; fallo?: string }
type Estado = 'guardado' | 'descartado';
const VERDE = '#12803b';
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const dia = (f: unknown) => String(f).split('-').reverse().join('/');

/** Fotos o PDF de albaranes, facturas o tickets, uno o muchos a la vez → apuntes rellenos para revisar. Se leen en el propio dispositivo. */
export function EscanearAlbaran({ apuntes, categorias, opciones, fallo }: {
  apuntes: Apunte[]; categorias: CategoriaFila[]; opciones: Opciones; fallo: (mensaje: string) => void;
}) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [progreso, setProgreso] = useState('');
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [docs, setDocs] = useState<Documento[]>([]);
  const [estados, setEstados] = useState<Record<string, Estado>>({});
  const [notas, setNotas] = useState<string[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [revisando, setRevisando] = useState<string | null>(null);
  const [cuenta, setCuenta] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const lectura = useMemo(() => ({ memoria: memoriaProveedores(apuntes), propios: CLUB }), [apuntes]);

  // Las miniaturas ocupan memoria: fuera al salir o al empezar otra tanda.
  const urls = useRef<string[]>([]);
  const soltar = () => { for (const u of urls.current) URL.revokeObjectURL(u); urls.current = []; };
  useEffect(() => soltar, []);

  const leer = async (files: File[]) => {
    fallo(''); setError(''); setProgreso('Preparando…');
    soltar();
    const nuevos: Archivo[] = files.map(f => ({ nombre: f.name, url: URL.createObjectURL(f), foto: f.type.startsWith('image/') }));
    urls.current = nuevos.map(a => a.url);
    const hojas: Hoja[] = [], avisos: string[] = [];
    try {
      // El lector pesa: solo se carga al usarlo.
      const { leerArchivo } = await import('@/lib/albaranes/documento');
      // De uno en uno: el lector ya reparte cada foto entre varios procesos.
      for (const [i, f] of files.entries()) {
        const cual = files.length > 1 ? ` ${i + 1} de ${files.length}` : '';
        try {
          const { paginas, sinLeer } = await leerArchivo(f, (e, parte) => setProgreso(e === 'cargando-lector' ? 'Descargando el lector…'
            : e === 'preparando' ? `Preparando${cual}…` : `Leyendo${cual}… ${Math.round((parte ?? 0) * 100)} %`));
          paginas.forEach((p, n) => {
            const hoja: Hoja = { id: `${i}-${n + 1}`, archivo: i, nombre: f.name, pagina: n + 1, ...p };
            hojas.push(...(nuevos[i]!.foto ? partirFoto(hoja, lectura) : [hoja]));
          });
          if (sinLeer) avisos.push(`${f.name}: ${plural(sinLeer, 'página se ha quedado', 'páginas se han quedado')} sin leer. Divide el PDF en dos.`);
        } catch (e) {
          console.error('[lector de albaranes]', e);
          nuevos[i]!.fallo = 'No se ha podido abrir';
        }
      }
      const leidos = agrupar(hojas, lectura);
      const mal = nuevos.filter(a => a.fallo);
      if (mal.length) avisos.push(`No se ha podido abrir: ${mal.map(a => a.nombre).join(', ')}.`);
      if (!leidos.length) return fallo('No se ha podido leer. Comprueba la conexión y que sean fotos o PDF.');
      const solo = leidos.length === 1 && !avisos.length;
      if (solo && !aApunte(leidos[0]!.leido, apuntes, categorias)) return fallo('No se ha entendido el documento. Prueba con una foto más de cerca y con luz, o añade el apunte a mano.');
      setArchivos(nuevos); setDocs(leidos); setEstados({}); setNotas(avisos); setCuenta('');
      // Un solo albarán: directo a su ficha, sin pasar por la lista.
      setRevisando(solo ? leidos[0]!.id : null);
      setAbierta(true);
    } catch (e) {
      console.error('[lector de albaranes]', e);
      fallo('No se ha podido leer. Comprueba la conexión y que sean fotos o PDF.');
    } finally {
      setProgreso('');
    }
  };

  const filas = docs.map(d => ({ d, estado: estados[d.id], b: estados[d.id] ? null : aApunte(d.leido, apuntes, categorias) }));
  const pendientes = filas.filter(f => !f.estado), listos = pendientes.filter(f => f.b && !f.b.avisos.length);
  const marcar = (id: string, e: Estado) => setEstados(v => ({ ...v, [id]: e }));
  const conCuenta = (b: Borrador) => ({ ...b.fijos, ...(cuenta ? { cuenta_id: cuenta } : {}) });

  const guardarListos = async () => {
    setGuardando(true); setError('');
    let mal = '', bien = 0;
    for (const { d, b } of listos) {
      const r = await guardarRecurso('movimientos', { conciliado: false, ...conCuenta(b!) }).catch(() => ({ ok: false as const, error: 'Sin conexión.' }));
      if (r.ok) { marcar(d.id, 'guardado'); bien++; } else { mal = `${d.leido.proveedor ?? 'Un albarán'}: ${r.error ?? 'no se ha podido guardar.'}`; break; }
    }
    setGuardando(false);
    if (mal) setError(mal);
    if (bien) router.refresh();
    if (!mal && bien === pendientes.length) setAbierta(false);
  };
  const juntar = (id: string) => setDocs(l => {
    const i = l.findIndex(d => d.id === id), antes = l.slice(0, i).findLastIndex(d => !estados[d.id]);
    return antes < 0 ? l : l.flatMap((d, k) => k === antes ? [unir(d, l[i]!, lectura)] : k === i ? [] : [d]);
  });
  const partir = (id: string) => setDocs(l => l.flatMap(d => d.id === id ? separar(d, lectura) : [d]));

  const actual = docs.find(d => d.id === revisando);
  const volver = () => { setRevisando(null); if (docs.length === 1) { setAbierta(false); setDocs([]); } };

  return <>
    <input ref={entrada} type="file" accept="image/*,application/pdf" multiple hidden aria-label="Fotos o PDF de los albaranes"
      onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void leer(f); }} />
    {pendientes.length > 0 && !abierta && !progreso && <button type="button" className={ui.btnSec} onClick={() => setAbierta(true)}>Seguir revisando ({pendientes.length})</button>}
    <button type="button" className={ui.btnSec} disabled={!!progreso} onClick={() => entrada.current?.click()} title="Fotos o PDF de albaranes, facturas o tickets. Puedes elegir varios a la vez.">
      {progreso ? <LoaderCircle size={16} aria-hidden /> : <ScanLine size={16} aria-hidden />} <span aria-live="polite">{progreso || 'Escanear albaranes'}</span></button>

    {abierta && actual && <Ficha key={actual.id} d={actual} b={aApunte(actual.leido, apuntes, categorias)} cuenta={cuenta} opciones={opciones} cerrar={volver}
      guardado={() => { marcar(actual.id, 'guardado'); volver(); router.refresh(); }} />}

    {abierta && !actual && <Ventana titulo={plural(docs.length, 'albarán leído', 'albaranes leídos')} Icono={ScanLine} color={VERDE} cerrar={() => setAbierta(false)} error={error}
      nota={resumen(archivos, docs)}
      izquierda={opciones.cuentas?.length ? <label className={s.cuenta}>Pagados desde <select className={ui.input} value={cuenta} onChange={e => setCuenta(e.target.value)}>
        <option value="">Sin indicar</option>{opciones.cuentas.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label> : undefined}
      acciones={<><button type="button" className={ui.btnSec} onClick={() => setAbierta(false)}>Cerrar</button>
        {listos.length > 0 && <button type="button" className={ui.btn} disabled={guardando} onClick={() => void guardarListos()}>{guardando ? 'Guardando…' : listos.length === pendientes.length ? `Guardar ${listos.length === 1 ? 'el albarán' : `los ${listos.length}`}` : `Guardar ${plural(listos.length, 'completo', 'completos')}`}</button>}</>}>
      {notas.map(n => <p key={n} className={ui.alert} role="alert">{n}</p>)}
      <ul className={s.lista}>{filas.map(({ d, b, estado }) => {
        const h = d.hojas[0]!, a = archivos[h.archivo], primero = pendientes[0]?.d.id === d.id;
        return <li key={d.id} data-estado={estado ?? (b ? b.avisos.length ? 'revisar' : 'listo' : 'mal')}>
          <a className={s.mini} href={a?.url} target="_blank" rel="noreferrer" title={`Ver ${h.nombre}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de un archivo local */}
            {a?.foto ? <img src={a.url} alt={`Foto de ${d.leido.proveedor ?? h.nombre}`} /> : <FileText size={24} aria-label="PDF" />}</a>
          <div className={s.datos}>
            <strong>{d.leido.proveedor ?? (b || estado ? 'Proveedor sin leer' : 'No se ha entendido')}</strong>
            <span>{[d.leido.numero && `Nº ${d.leido.numero}`, d.leido.fecha && dia(d.leido.fecha)].filter(Boolean).join(' · ')}</span>
            <small>{origen(d)}</small>
            {estado ? <em><Check size={14} aria-hidden />{estado === 'guardado' ? 'Guardado' : 'Descartado'}</em>
              : b ? b.avisos.map(t => <em key={t}><TriangleAlert size={14} aria-hidden />{t}</em>) : <em><TriangleAlert size={14} aria-hidden />Prueba con otra foto más de cerca, o rellénalo a mano.</em>}
          </div>
          <b className={s.importe}>{d.leido.total !== null ? euros(Math.round(d.leido.total * 100)) : '—'}</b>
          {!estado && <div className={s.botones}>
            <button type="button" className={ui.btnSec} disabled={guardando} onClick={() => setRevisando(d.id)}>{b ? 'Revisar' : 'Rellenar'}</button>
            {!primero && <button type="button" className={ui.btnGhost} disabled={guardando} onClick={() => juntar(d.id)} title="Son hojas del mismo albarán">Unir al anterior</button>}
            {d.hojas.length + d.copias.length > 1 && <button type="button" className={ui.btnGhost} disabled={guardando} onClick={() => partir(d.id)} title="Son albaranes distintos">Separar</button>}
            <button type="button" className={ui.btnGhost} disabled={guardando} onClick={() => marcar(d.id, 'descartado')}>Descartar</button>
          </div>}
        </li>;
      })}</ul>
    </Ventana>}
  </>;
}

/** La ficha de siempre, rellena con lo leído. */
function Ficha({ d, b, cuenta, opciones, cerrar, guardado }: { d: Documento; b: Borrador | null; cuenta: string; opciones: Opciones; cerrar: () => void; guardado: () => void }) {
  // Lo de al abrir: que no cambie debajo de quien lo está corrigiendo.
  const [fijos] = useState(() => ({ tipo: 'gasto', ...(b?.fijos ?? {}), ...(cuenta ? { cuenta_id: cuenta } : {}) }));
  const varias = d.hojas.length + d.copias.length > 1 ? `${origen(d)}.` : '';
  return <Formulario recurso={{ ...RECURSOS.movimientos!, descripcion: ['Leído del documento: compruébalo antes de guardar.', varias, ...(b?.avisos ?? [])].filter(Boolean).join(' ') }} fila={null} fijos={fijos}
    titulo="Revisar albarán" opciones={opciones} puedeEscribir cerrar={cerrar} guardado={guardado} />;
}

/** De dónde sale: «3 hojas», «Página 2 de tal.pdf», «Parte 1 de la foto», «1 foto repetida». */
function origen({ hojas, copias }: Documento): string {
  const h = hojas[0]!, n = hojas.length;
  const mismo = hojas.every(x => x.archivo === h.archivo);
  const base = n > 1 ? `${n} hojas del mismo albarán${mismo ? `, páginas ${hojas.map(x => x.pagina).join(', ')} de ${h.nombre}` : ''}`
    : h.parte ? `Parte ${h.parte} de ${h.nombre}` : /\.pdf$/i.test(h.nombre) ? `Página ${h.pagina} de ${h.nombre}` : h.nombre;
  return copias.length ? `${base} · ${plural(copias.length, 'foto repetida, no se cuenta', 'fotos repetidas, no se cuentan')}` : base;
}

function resumen(archivos: Archivo[], docs: Documento[]): string {
  const varias = docs.filter(d => d.hojas.length > 1).length, copias = docs.reduce((t, d) => t + d.copias.length, 0);
  return [`De ${plural(archivos.length, 'archivo', 'archivos')}.`, varias && `${plural(varias, 'tiene', 'tienen')} varias hojas.`, copias && `${plural(copias, 'foto repetida', 'fotos repetidas')}.`, 'Compruébalos antes de guardar.'].filter(Boolean).join(' ');
}
