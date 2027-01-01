import { CATEGORIAS, categoriaDe, tinte, type EquipoPanel } from '@/lib/gestion/categorias';
import { etiquetaDia, hhmm } from '@/lib/gestion/calendario';
import type { PartidoCasa } from '@/lib/gestion/federacion';
import { diaMadrid } from '@/lib/gestion/formato';
import { campoPorConfirmar } from './ocupacion';
import styles from './quien-entrena.module.css';

export interface Sesion { id: string; equipo: string; dia: string; desde: number; hasta: number; lugar: string }

/** Semana por equipos: a qué hora entrena cada uno, quién juega en casa y quién no tiene nada. */
export function QuienEntrena({ equipos, sesiones, partidos, dias, onAbrir }: {
  equipos: EquipoPanel[]; sesiones: Sesion[]; partidos: PartidoCasa[]; dias: string[]; onAbrir: (id: string) => void;
}) {
  const hoy = diaMadrid();
  const activos = equipos.filter(e => e.activo);
  const entrenan = activos.filter(e => sesiones.some(s => s.equipo === e.id));
  const no = activos.filter(e => !entrenan.includes(e));
  if (!activos.length) return null;
  return <section className={styles.caja} aria-labelledby="quien-entrena">
    <header>
      <h2 id="quien-entrena">Quién entrena esta semana</h2>
      <p><b data-si>{entrenan.length}</b> entrenan <b data-no={no.length || undefined}>{no.length}</b> sin entrenamiento</p>
    </header>
    <div className={styles.marco}><table className={styles.tabla}>
      <thead><tr><th scope="col">Equipo</th>{dias.map(d => <th key={d} scope="col" data-hoy={d === hoy || undefined}>{etiquetaDia(d)}</th>)}<th scope="col">Sesiones</th></tr></thead>
      <tbody>{CATEGORIAS.flatMap(c => activos.filter(e => categoriaDe(e.categoria).id === c.id)).map(e => {
        const suyas = sesiones.filter(s => s.equipo === e.id);
        return <tr key={e.id} style={tinte(categoriaDe(e.categoria).color)} data-no={!suyas.length || undefined}>
          <th scope="row">{e.nombre}</th>
          {dias.map(d => {
            const ses = suyas.filter(s => s.dia === d).sort((a, b) => a.desde - b.desde), par = partidos.filter(p => p.slug === e.slug && p.dia === d);
            return <td key={d} data-hoy={d === hoy || undefined}>
              {ses.map(s => <button key={s.id} type="button" className={styles.sesion} onClick={() => onAbrir(s.id)}><b>{hhmm(s.desde)}–{hhmm(s.hasta)}</b>{s.lugar && <small>{s.lugar}</small>}</button>)}
              {par.map(p => <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className={styles.partido} title={`${p.equipo} – ${p.rival} · ${campoPorConfirmar(p.campo) ? 'campo por confirmar' : p.campo}`}>
                <b>{p.marcador ?? (p.desde === null ? 'Partido' : hhmm(p.desde))}</b><small>{p.rival}</small></a>)}
            </td>;
          })}
          <td className={styles.total}>{suyas.length ? suyas.length : <span>No entrena</span>}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <p className={styles.leyenda}><i data-t="s" />Entrenamiento<i data-t="p" />Partido en casa (federación)</p>
  </section>;
}
