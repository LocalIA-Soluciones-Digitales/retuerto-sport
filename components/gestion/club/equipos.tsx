'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { HeartPulse, Plus, Search, Users } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { RECURSOS } from '@/lib/gestion/recursos';
import type { Fila } from '../campos';
import { Avatar, Formulario } from '../recurso';
import ui from '../ui.module.css';
import styles from './club.module.css';

export interface Plantilla { total: number; noAptos: number }
export interface Tecnico { staff_id: string; nombre: string; funcion: string | null }

const FUNCION: Record<string, string> = { entrenador: 'Entrenador/a', segundo: 'Segundo/a', delegado: 'Delegado/a', preparador: 'Prep. físico' };

/** Equipos en tarjetas, agrupados por categoría: plantilla, no aptos y cuerpo técnico de un vistazo. */
export function TableroEquipos({ equipos, plantillas, tecnicos, opciones, puedeEscribir }: {
  equipos: Fila[]; plantillas: Record<string, Plantilla>; tecnicos: Record<string, Tecnico[]>; opciones: Opciones; puedeEscribir: boolean;
}) {
  const router = useRouter();
  const r = RECURSOS.equipos;
  const [buscar, setBuscar] = useState('');
  const [editando, setEditando] = useState<Fila | 'nuevo' | null>(null);
  const categorias = r.campos.find(c => c.clave === 'categoria')!.opciones!;
  const q = buscar.trim().toLowerCase();
  const grupos = useMemo(() => categorias.map(([v, l]) => [l, equipos
    .filter(e => e.categoria === v && (!q || String(e.nombre).toLowerCase().includes(q) || (tecnicos[String(e.id)] ?? []).some(t => t.nombre.toLowerCase().includes(q))))
    .sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0) || String(a.nombre).localeCompare(String(b.nombre)))] as const).filter(([, l]) => l.length),
  [categorias, equipos, q, tecnicos]);
  const total = Object.values(plantillas).reduce((s, p) => s + p.total, 0);
  const sinTecnico = equipos.filter(e => e.activo && !(tecnicos[String(e.id)] ?? []).length).length;

  return <section className={ui.section}>
    <div className={ui.toolbar}>
      <label className={ui.search}><Search size={16} aria-hidden />
        <input className={ui.input} type="search" placeholder="Buscar equipo o entrenador…" value={buscar} onChange={e => setBuscar(e.target.value)} aria-label="Buscar equipos" />
      </label>
      <span className={ui.count}>{equipos.length} equipos · {total} jugadores{sinTecnico ? ` · ${sinTecnico} sin cuerpo técnico` : ''}</span>
      {puedeEscribir && <button className={ui.btn} style={{ marginLeft: 'auto' }} onClick={() => setEditando('nuevo')}><Plus size={17} aria-hidden />Añadir equipo</button>}
    </div>
    {grupos.length === 0 ? <p className={ui.empty}>{equipos.length ? 'Nada coincide con la búsqueda.' : 'Todavía no hay equipos.'}</p> : grupos.map(([cat, lista]) => <div key={cat} className={styles.grupo}>
      <h2 className={styles.grupoTitulo}>{cat}<small>{lista.length}</small></h2>
      <ul className={styles.tarjetas}>{lista.map(e => {
        const id = String(e.id);
        const p = plantillas[id] ?? { total: 0, noAptos: 0 };
        const tec = tecnicos[id] ?? [];
        return <li key={id} className={styles.tarjeta} data-inactivo={!e.activo || undefined}>
          <button type="button" className={styles.tarjetaCab} onClick={() => setEditando(e)} aria-label={`Editar ${String(e.nombre)}`}>
            <strong>{String(e.nombre)}</strong>
            {!e.activo && <span className={`${ui.badge} ${ui.neutro}`}>Inactivo</span>}
          </button>
          <div className={styles.cifras}>
            <Link href={`/gestion/jugadores?equipo=${id}`} className={styles.cifra}><Users size={14} aria-hidden /><b>{p.total}</b> jugadores</Link>
            <span className={styles.cifra} data-alerta={p.noAptos > 0 || undefined}><HeartPulse size={14} aria-hidden /><b>{p.noAptos}</b> no aptos</span>
          </div>
          {tec.length ? <ul className={styles.tecnicos}>{tec.map(t => <li key={t.staff_id}><Avatar nombre={t.nombre} /><span>{t.nombre}<small>{FUNCION[t.funcion ?? ''] ?? t.funcion ?? ''}</small></span></li>)}</ul>
            : <p className={styles.sinTecnico}>Sin cuerpo técnico asignado</p>}
        </li>;
      })}</ul>
    </div>)}
    {editando && <Formulario recurso={r} fila={editando === 'nuevo' ? null : editando} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)} guardado={() => { setEditando(null); router.refresh(); }} />}
  </section>;
}
