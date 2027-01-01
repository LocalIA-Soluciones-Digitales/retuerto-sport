'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, ShieldCheck, X } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, fechaCorta } from '@/lib/gestion/formato';
import { LISTA_ROLES, ROLES, type Rol } from '@/lib/gestion/roles';
import ui from '../ui.module.css';

export interface Usuario {
  id: string; email: string; nombre: string; telefono: string | null; roles: Rol[]; activo: boolean;
  vinculado: boolean; certificado_caduca: string | null; equipos: string[] | null;
}

const QUE_HACE: Record<Rol, string> = {
  admin: 'Todo el panel y los usuarios. No ve los datos clínicos del fisio.',
  presidencia: 'Contabilidad, cobros, presupuesto y registro de cambios.',
  tesoreria: 'Apuntes, cuentas, cuotas y cobros a familias.',
  secretaria: 'Jugadores, familias, fichas y documentación.',
  coordinacion: 'Equipos, entrenadores, instalaciones y asistencia.',
  entrenador: 'Sus equipos: jugadores, entrenamientos y asistencia.',
  fisio: 'Agenda, citas, lesiones y fichas clínicas (solo él o ella).',
  loteria: 'Sorteos, talonarios y ventas de lotería.',
  tienda: 'Productos y pedidos de la tienda.',
  eventos: 'Eventos, campus, inscripciones y voluntariado.',
  comunicacion: 'Avisos a familias y equipos.',
};

interface Borrador { id?: string; email: string; nombre: string; telefono: string; roles: Rol[]; certificado_caduca: string; activo: boolean }
const vacio: Borrador = { email: '', nombre: '', telefono: '', roles: [], certificado_caduca: '', activo: true };

export function Usuarios({ usuarios }: { usuarios: Usuario[] }) {
  const [buscar, setBuscar] = useState('');
  const [editando, setEditando] = useState<Borrador | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const hoy = diaMadrid();
  const visibles = useMemo(() => {
    const q = buscar.trim().toLocaleLowerCase('es');
    return usuarios.filter(u => !q || `${u.nombre} ${u.email} ${u.roles.map(r => ROLES[r]).join(' ')}`.toLocaleLowerCase('es').includes(q));
  }, [usuarios, buscar]);

  return <section className={ui.section}>
    <div className={ui.toolbar}>
      <label className={ui.search}><Search size={16} aria-hidden />
        <input className={ui.input} type="search" placeholder="Buscar por nombre, correo o rol" aria-label="Buscar usuarios" value={buscar} onChange={e => setBuscar(e.target.value)} /></label>
      <button type="button" className={ui.btn} style={{ marginLeft: 'auto' }} onClick={() => { setAviso(null); setEditando({ ...vacio }); }}><Plus size={16} aria-hidden /> Añadir persona</button>
    </div>
    {aviso && <p className={`${ui.alert} ${ui.success}`} role="status">{aviso}</p>}
    {visibles.length === 0 ? <p className={ui.empty}>{usuarios.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay nadie con acceso al panel.'}</p> :
      <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr><th scope="col">Persona</th><th scope="col">Roles</th><th scope="col">Acceso</th><th scope="col">Certificado de delitos sexuales</th></tr></thead>
        <tbody>{visibles.map(u => {
          const caducado = !!u.certificado_caduca && u.certificado_caduca < hoy;
          return <tr key={u.id}>
            <td><button type="button" className={ui.btnGhost} style={{ padding: 0, textAlign: 'left', minHeight: 0 }}
              onClick={() => { setAviso(null); setEditando({ id: u.id, email: u.email, nombre: u.nombre, telefono: u.telefono ?? '', roles: u.roles, certificado_caduca: u.certificado_caduca ?? '', activo: u.activo }); }}>
              <span className={ui.strong}>{u.nombre || u.email}</span></button>
              <br /><span className={ui.muted}>{u.email}</span></td>
            <td data-label="Roles" className={ui.ancho}>{u.roles.length ? <span className={ui.chips}>{u.roles.map(r => <span key={r} className={`${ui.badge} ${r === 'admin' ? ui.info : ui.neutro}`}>{ROLES[r] ?? r}</span>)}</span> : <span className={ui.muted}>Sin roles</span>}</td>
            <td className={ui.nowrap} data-label="Acceso">{!u.activo ? <span className={`${ui.badge} ${ui.neutro}`}>Desactivado</span>
              : u.vinculado ? <span className={`${ui.badge} ${ui.ok}`}>Activo</span>
              : <span className={`${ui.badge} ${ui.aviso}`} title="Entrará en /acceso con este correo">Pendiente de primer acceso</span>}</td>
            <td className={ui.nowrap} data-label="Certificado">{u.certificado_caduca ? <span className={caducado ? `${ui.badge} ${ui.error}` : undefined}>{caducado ? 'Caducado ' : 'Hasta '}{fechaCorta(u.certificado_caduca)}</span> : <span className={ui.muted}>—</span>}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    {editando && <Ficha inicial={editando} cerrar={() => setEditando(null)} guardado={m => { setEditando(null); setAviso(m); }} />}
  </section>;
}

function Ficha({ inicial, cerrar, guardado }: { inicial: Borrador; cerrar: () => void; guardado: (m: string) => void }) {
  const router = useRouter();
  const [b, setB] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cerrar]);
  const alternar = (r: Rol) => setB(x => ({ ...x, roles: x.roles.includes(r) ? x.roles.filter(y => y !== r) : [...x.roles, r] }));

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!b.roles.length && b.activo) { setError('Elige al menos un rol, o desactiva el acceso.'); return; }
    iniciar(async () => {
      const res = await accion('retuerto_usuarios_guardar', { p_datos: {
        ...(b.id ? { id: b.id } : {}), email: b.email.trim().toLowerCase(), nombre: b.nombre.trim(), telefono: b.telefono.trim() || null,
        roles: b.roles, certificado_caduca: b.certificado_caduca || null, activo: b.activo,
      } });
      if (!res.ok) { setError(res.error ?? 'No se pudo guardar.'); return; }
      router.refresh();
      guardado(b.id ? `Guardados los cambios de ${b.nombre || b.email}.` : `${b.nombre || b.email} ya puede entrar en /acceso: la primera vez, con «Es mi primera vez».`);
    });
  };
  const titulo = b.id ? 'Editar persona' : 'Añadir persona';
  return <div className={ui.overlay} onMouseDown={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <form className={ui.drawer} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={guardar}>
      <div className={ui.drawerHead}><h2>{titulo}</h2><button type="button" className={ui.btnGhost} onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden /></button></div>
      <div className={ui.drawerBody}>
        <div className={ui.form}>
          <label className={ui.field}><span className={ui.label}>Nombre <em>*</em></span>
            <input className={ui.input} required value={b.nombre} onChange={e => setB({ ...b, nombre: e.target.value })} autoComplete="off" /></label>
          <label className={ui.field}><span className={ui.label}>Correo <em>*</em></span>
            <input className={ui.input} type="email" required value={b.email} onChange={e => setB({ ...b, email: e.target.value })} autoComplete="off" />
            <span className={ui.help}>Con este correo entra en /acceso (la primera vez pulsa «Es mi primera vez»).</span></label>
          <label className={ui.field}><span className={ui.label}>Teléfono</span>
            <input className={ui.input} type="tel" value={b.telefono} onChange={e => setB({ ...b, telefono: e.target.value })} autoComplete="off" /></label>
          <label className={ui.field}><span className={ui.label}>Certificado de delitos sexuales: caduca</span>
            <input className={ui.input} type="date" value={b.certificado_caduca} onChange={e => setB({ ...b, certificado_caduca: e.target.value })} />
            <span className={ui.help}>Obligatorio para quien trabaja con menores.</span></label>
          <fieldset className={ui.fieldWide} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            <legend className={ui.label} style={{ marginBottom: 8 }}>Roles</legend>
            {LISTA_ROLES.map(r => <label key={r} className={ui.check} style={{ alignItems: 'flex-start', minHeight: 0 }}>
              <input type="checkbox" checked={b.roles.includes(r)} onChange={() => alternar(r)} style={{ marginTop: 2 }} />
              <span>{ROLES[r]}<br /><span className={ui.help} style={{ fontWeight: 400 }}>{QUE_HACE[r]}</span></span>
            </label>)}
          </fieldset>
          <label className={`${ui.check} ${ui.fieldWide}`}><input type="checkbox" checked={b.activo} onChange={e => setB({ ...b, activo: e.target.checked })} /> Acceso activo</label>
        </div>
        <p className={`${ui.alert} ${ui.info}`} style={{ display: 'flex', gap: 8 }}><ShieldCheck size={18} aria-hidden style={{ flex: 'none' }} />
          <span>Las lesiones y fichas clínicas solo las ve el rol Fisioterapia. Ni Administración ni Presidencia pueden abrirlas: son datos de salud (RGPD).</span></p>
        {error && <p className={ui.alert} role="alert">{error}</p>}
      </div>
      <div className={ui.drawerFoot}>
        <button type="button" className={ui.btnSec} onClick={cerrar}>Cancelar</button>
        <button type="submit" className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  </div>;
}
