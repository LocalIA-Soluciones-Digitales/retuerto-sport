'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import { diaMadrid, fecha } from '@/lib/gestion/formato';
import { LISTA_ROLES, ROLES, type Rol } from '@/lib/gestion/roles';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Avatar } from '../recurso';
import { vigencia } from '../resumenes';
import ui from '../ui.module.css';
import { Bloque, Interruptor, Tarjeta, Ventana } from '../ventana';
import s from './admin.module.css';

export interface Usuario {
  id: string; email: string; nombre: string; telefono: string | null; roles: Rol[]; activo: boolean;
  vinculado: boolean; certificado_caduca: string | null; equipos: string[] | null;
}

const QUE_HACE: Record<Rol, string> = {
  admin: 'Todo el panel, los usuarios, las preguntas del chat y el registro de cambios. No ve los datos clínicos del fisio.',
  presidencia: 'Contabilidad, cobros, presupuesto y la vida del club.',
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

const COLOR_ROL: Record<Rol, string> = {
  admin: '#1b1b22', presidencia: '#b4102f', tesoreria: '#157a43', secretaria: '#1763c6', coordinacion: '#c05a00', entrenador: '#475569', fisio: '#0e7f8c', loteria: '#a16207', tienda: '#7c3aed', eventos: '#be185d', comunicacion: '#4f46e5',
};

interface Borrador { id?: string; email: string; nombre: string; telefono: string; roles: Rol[]; certificado_caduca: string; activo: boolean }
const vacio: Borrador = { email: '', nombre: '', telefono: '', roles: [], certificado_caduca: '', activo: true };

export function Usuarios({ usuarios }: { usuarios: Usuario[] }) {
  const [buscar, setBuscar] = useState('');
  const [rol, setRol] = useState('');
  const [ver, setVer] = useState<'todos' | 'nuevos' | 'mal' | 'baja'>('todos');
  const [editando, setEditando] = useState<Borrador | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const hoy = diaMadrid(), q = normal(buscar.trim());
  const base = usuarios.filter(u => (!rol || u.roles.includes(rol as Rol)) && (!q || normal(`${u.nombre} ${u.email} ${u.roles.map(r => ROLES[r]).join(' ')}`).includes(q)));
  const entra = (u: Usuario, v: typeof ver) => v === 'baja' ? !u.activo : u.activo && (v === 'todos' || (v === 'nuevos' ? !u.vinculado : vigencia(u.certificado_caduca, hoy) === 'caducado'));
  const visibles = base.filter(u => entra(u, ver)), n = (v: typeof ver) => base.filter(u => entra(u, v)).length;

  return <section className={ui.section}>
    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={setBuscar} placeholder="Nombre, correo o rol…" etiqueta="Buscar usuarios" />
      <Segmento etiqueta="Cuáles" valor={ver} cambiar={setVer} opciones={[{ valor: 'todos', texto: 'Con acceso', n: n('todos') }, { valor: 'nuevos', texto: 'Aún no han entrado', n: n('nuevos') }, { valor: 'mal', texto: 'Certificado caducado', n: n('mal'), tono: 'critico' }, ...(n('baja') ? [{ valor: 'baja' as const, texto: 'Desactivados', n: n('baja') }] : [])]} />
      <Desplegable etiqueta="Rol" valor={rol} cambiar={setRol} todos="Todos los roles" opciones={LISTA_ROLES.filter(r => usuarios.some(u => u.roles.includes(r))).map(r => [r, ROLES[r]] as const)} />
      <div className={ls.fin}><button type="button" className={ui.btn} onClick={() => { setAviso(null); setEditando({ ...vacio }); }}><Plus size={16} aria-hidden /> Añadir persona</button></div>
    </div>
    {aviso && <p className={ui.success} role="status">{aviso}</p>}
    {visibles.length === 0 ? <p className={ui.empty}>{usuarios.length ? 'Nadie coincide.' : 'Todavía no hay nadie con acceso al panel.'}</p> :
      <div className={ls.grupo} style={conColor('#1b1b22')}><ul className={ls.filas}>{visibles.map(u => {
        const c = vigencia(u.certificado_caduca, hoy), nombre = u.nombre || u.email;
        const abrir = () => { setAviso(null); setEditando({ id: u.id, email: u.email, nombre: u.nombre, telefono: u.telefono ?? '', roles: u.roles, certificado_caduca: u.certificado_caduca ?? '', activo: u.activo }); };
        return <li key={u.id} className={`${ls.fila} ${s.usuario}`}>
          <span className={ls.quien}><Avatar nombre={nombre} /><span className={ls.texto}><button type="button" onClick={abrir}>{nombre}</button><small>{u.email}</small></span></span>
          <span className={s.roles}>{u.roles.map(r => <span key={r} className={ls.pill} style={conColor(COLOR_ROL[r] ?? '#64748b')}>{ROLES[r] ?? r}</span>)}{!u.roles.length && <span className={ui.muted}>Sin roles</span>}</span>
          <span className={ls.pill} style={conColor(!u.activo ? '#64748b' : u.vinculado ? '#157a43' : '#b87708')}>{!u.activo ? 'Desactivado' : u.vinculado ? 'Ya entra' : 'Aún no ha entrado'}</span>
          <span className={ls.dato}>{c === 'falta' ? 'Sin certificado apuntado' : <><b style={{ color: c === 'caducado' ? '#c62828' : c === 'pronto' ? '#96600a' : undefined }}>{c === 'caducado' ? 'Certificado caducado' : 'Certificado en vigor'}</b><br />{c === 'caducado' ? 'desde el ' : 'hasta el '}{fecha(u.certificado_caduca)}</>}</span>
          <button type="button" className={ls.botonIcono} onClick={abrir} aria-label={`Editar a ${nombre}`}><Pencil size={16} aria-hidden /></button>
        </li>;
      })}</ul></div>}
    {editando && <Ficha inicial={editando} cerrar={() => setEditando(null)} guardado={m => { setEditando(null); setAviso(m); }} />}
  </section>;
}

function Ficha({ inicial, cerrar, guardado }: { inicial: Borrador; cerrar: () => void; guardado: (m: string) => void }) {
  const router = useRouter();
  const [b, setB] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const alternar = (r: Rol) => setB(x => ({ ...x, roles: x.roles.includes(r) ? x.roles.filter(y => y !== r) : [...x.roles, r] }));

  const guardar = () => {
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
  const nombre = b.nombre.trim() || 'Nombre de la persona', cert = vigencia(b.certificado_caduca || null, diaMadrid());
  return <Ventana titulo={titulo} nota={b.id ? b.email : 'Podrá entrar en el panel con su correo.'} Icono={b.id ? UserCog : UserPlus} color="#1763c6" cerrar={cerrar} enviar={guardar} enfocar={!b.id} error={error}
    tituloLado="Lo que podrá hacer" lado={<Tarjeta arriba={b.activo ? 'Acceso activo' : 'Acceso desactivado'} grande={nombre} abajo={b.email.trim() || 'Sin correo todavía'}
      lineas={[['Certificado', cert === 'falta' ? 'Sin apuntar' : `${cert === 'caducado' ? 'Caducado el' : 'Hasta el'} ${fecha(b.certificado_caduca)}`]]}>
      {b.roles.length ? b.roles.map(r => <span key={r} className={ls.pill} style={conColor(COLOR_ROL[r] ?? '#64748b')}>{ROLES[r]}</span>) : <span className={ui.muted}>Elige al menos un rol</span>}
    </Tarjeta>}
    acciones={<><button type="button" className={ui.btnSec} onClick={cerrar}>Cancelar</button>
      <button type="submit" className={ui.btn} disabled={pendiente}>{pendiente ? 'Guardando…' : b.id ? 'Guardar' : 'Dar acceso'}</button></>}>
    <Bloque titulo="Quién es"><div className={ui.form}>
      <label className={ui.field}><span className={ui.label}>Nombre <em>*</em></span>
        <input className={ui.input} type="text" required value={b.nombre} onChange={e => setB({ ...b, nombre: e.target.value })} autoComplete="off" /></label>
      <label className={ui.field}><span className={ui.label}>Teléfono</span>
        <input className={ui.input} type="tel" value={b.telefono} onChange={e => setB({ ...b, telefono: e.target.value })} autoComplete="off" /></label>
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Correo <em>*</em></span>
        <input className={ui.input} type="email" required value={b.email} onChange={e => setB({ ...b, email: e.target.value })} autoComplete="off" />
        <span className={ui.help}>Con este correo entra en /acceso (la primera vez pulsa «Es mi primera vez»).</span></label>
    </div></Bloque>
    <Bloque titulo="Sus roles" extra={`${b.roles.length} de ${LISTA_ROLES.length}`}>
      <div className={s.rolesElegir}>{LISTA_ROLES.map(r => <label key={r} className={s.rol} style={conColor(COLOR_ROL[r])}>
        <input type="checkbox" checked={b.roles.includes(r)} onChange={() => alternar(r)} />
        <span><b>{ROLES[r]}</b><small>{QUE_HACE[r]}</small></span>
      </label>)}</div>
      <p className={`${ui.alert} ${ui.info}`} style={{ display: 'flex', gap: 8, margin: 0 }}><ShieldCheck size={18} aria-hidden style={{ flex: 'none' }} />
        <span>Las lesiones y fichas clínicas solo las ve el rol Fisioterapia. Ni Administración ni Presidencia pueden abrirlas: son datos de salud (RGPD).</span></p>
    </Bloque>
    <Bloque titulo="Certificado y acceso"><div className={ui.form}>
      <label className={`${ui.field} ${ui.fieldWide}`}><span className={ui.label}>Certificado de delitos sexuales: caduca</span>
        <input className={ui.input} type="date" value={b.certificado_caduca} onChange={e => setB({ ...b, certificado_caduca: e.target.value })} />
        <span className={ui.help}>Obligatorio para quien trabaja con menores.</span></label>
      <Interruptor titulo="Acceso activo" ayuda="Si lo quitas, deja de poder entrar sin borrar su ficha." valor={b.activo} cambiar={v => setB({ ...b, activo: v })} />
    </div></Bloque>
  </Ventana>;
}
