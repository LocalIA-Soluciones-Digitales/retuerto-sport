import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Megaphone, TriangleAlert } from 'lucide-react';
import styles from '@/components/gestion/inicio/inicio.module.css';
import ui from '@/components/gestion/ui.module.css';
import { euros, fechaCorta, fechaHora, hora } from '@/lib/gestion/formato';
import { seccionesVisibles } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Inicio' };

interface Inicio {
  temporada: string;
  hoy: string;
  fisio?: { citas_hoy: number; pendientes: number; lesionados: number };
  economia?: { saldo_centimos: number; pendiente_centimos: number; vencido_centimos: number; ingresos_temporada: number; gastos_temporada: number };
  loteria?: { id: string; nombre: string; total: number; comprometidas: number }[];
  secretaria?: { documentos_caducados: number; documentos_por_caducar: number; documentos_pendientes: number; certificados_caducados: number; jugadores: number; familias: number };
  instalaciones_hoy?: { titulo: string; espacio: string; fraccion: string; inicio: string; fin: string }[];
  tienda?: { por_preparar: number; sin_pagar: number };
  eventos?: { id: string; titulo: string; inicio: string; plazas: number | null; inscritos: number }[];
  avisos: { id: string; titulo: string; cuerpo: string; created_at: string }[];
}

const FRACCION: Record<string, string> = { completo: 'Campo entero', mitad_1: 'Mitad 1', mitad_2: 'Mitad 2' };

function Kpi({ label, valor, nota, alerta, href }: { label: string; valor: React.ReactNode; nota?: string; alerta?: boolean; href?: string }) {
  const contenido = <>
    <span className={ui.kpiLabel}>{label}</span>
    <span className={ui.kpiValue}>{valor}</span>
    {nota && <span className={ui.kpiNote}>{nota}</span>}
  </>;
  const clase = `${ui.kpi} ${alerta ? ui.kpiAlert : ''}`;
  return href ? <Link href={href} className={`${clase} ${styles.kpiLink}`}>{contenido}</Link> : <div className={clase}>{contenido}</div>;
}

function Bloque({ titulo, href, children }: { titulo: string; href?: string; children: React.ReactNode }) {
  return <section className={styles.bloque}>
    <h2 className={styles.bloqueTitulo}>{titulo}{href && <Link href={href}>Abrir <ArrowRight size={13} aria-hidden style={{ verticalAlign: '-2px' }} /></Link>}</h2>
    {children}
  </section>;
}

type Props = { searchParams: Promise<{ aviso?: string }> };

export default async function Inicio({ searchParams }: Props) {
  const sesion = await exigirSeccion('/gestion');
  const { aviso } = await searchParams;
  const { data: d, error } = await rpc<Inicio>('retuerto_panel_inicio');
  const nombre = (sesion.staff?.nombre ?? sesion.email).split(/[ (]/)[0];
  const accesos = seccionesVisibles(sesion.roles).filter(s => s.href !== '/gestion');

  return <div className={ui.page}>
    <header className={ui.head}>
      <div>
        <h1 className={styles.saludo}>Hola, {nombre}</h1>
        {d && <p className={ui.sub}>{fechaCorta(d.hoy)} · Temporada {d.temporada.replace('-', '/')}</p>}
      </div>
    </header>

    {aviso === 'sin-permiso' && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No tienes acceso a esa sección. Si lo necesitas, pide a administración que te añada el rol.</p>}
    {error && <p className={ui.alert} role="alert">{mensajeError(error)}</p>}

    {d?.economia && <Bloque titulo="Economía" href="/gestion/contabilidad">
      <div className={ui.kpis}>
        <Kpi label="Saldo en cuentas" valor={euros(d.economia.saldo_centimos)} href="/gestion/contabilidad" />
        <Kpi label="Pendiente de cobro" valor={euros(d.economia.pendiente_centimos)} href="/gestion/cobros" />
        <Kpi label="Vencido" valor={euros(d.economia.vencido_centimos)} alerta={d.economia.vencido_centimos > 0} nota="Cargos con fecha pasada" href="/gestion/cobros?tab=familias" />
        <Kpi label="Ingresos temporada" valor={euros(d.economia.ingresos_temporada)} />
        <Kpi label="Gastos temporada" valor={euros(d.economia.gastos_temporada)} nota={`Resultado ${euros(d.economia.ingresos_temporada - d.economia.gastos_temporada)}`} />
      </div>
    </Bloque>}

    {d?.fisio && <Bloque titulo="Fisioterapia" href="/gestion/fisio">
      <div className={ui.kpis}>
        <Kpi label="Citas hoy" valor={d.fisio.citas_hoy} href="/gestion/fisio" />
        <Kpi label="Por confirmar" valor={d.fisio.pendientes} alerta={d.fisio.pendientes > 0} nota="Pedidas desde Mi club" href="/gestion/fisio" />
        <Kpi label="Jugadores no aptos" valor={d.fisio.lesionados} nota="Lesionados o en recuperación" />
      </div>
    </Bloque>}

    {d?.secretaria && <Bloque titulo="Secretaría" href="/gestion/documentos">
      <div className={ui.kpis}>
        <Kpi label="Documentos caducados" valor={d.secretaria.documentos_caducados} alerta={d.secretaria.documentos_caducados > 0} href="/gestion/documentos" />
        <Kpi label="Caducan en 30 días" valor={d.secretaria.documentos_por_caducar} href="/gestion/documentos" />
        <Kpi label="Documentos pendientes" valor={d.secretaria.documentos_pendientes} nota="Sin entregar o rechazados" href="/gestion/documentos" />
        <Kpi label="Certificados sin vigencia" valor={d.secretaria.certificados_caducados} alerta={d.secretaria.certificados_caducados > 0} nota="Delitos sexuales: staff y voluntariado" />
        <Kpi label="Jugadores activos" valor={d.secretaria.jugadores} nota={`${d.secretaria.familias} familias`} />
      </div>
    </Bloque>}

    {d?.loteria && d.loteria.length > 0 && <Bloque titulo="Lotería" href="/gestion/loteria">
      <div className={ui.grid2}>{d.loteria.map(s => {
        const pct = s.total ? Math.min(100, Math.round((s.comprometidas / s.total) * 100)) : 0;
        return <div key={s.id} className={`${ui.cardFlat} ${styles.progreso}`}>
          <div className={styles.progresoCab}><strong>{s.nombre}</strong><span>{s.comprometidas} de {s.total} · {pct}%</span></div>
          <div className={ui.bar} role="img" aria-label={`${s.comprometidas} de ${s.total} vendidas o entregadas en talonarios`}><div className={ui.barFill} style={{ width: `${pct}%` }} /></div>
          <span className={ui.help}>Vendidas o entregadas en talonarios</span>
        </div>;
      })}</div>
    </Bloque>}

    {d?.tienda && <Bloque titulo="Tienda" href="/gestion/tienda">
      <div className={ui.kpis}>
        <Kpi label="Pedidos por preparar" valor={d.tienda.por_preparar} alerta={d.tienda.por_preparar > 0} nota="Pagados" href="/gestion/tienda" />
        <Kpi label="Sin pagar" valor={d.tienda.sin_pagar} href="/gestion/tienda" />
      </div>
    </Bloque>}

    {d?.instalaciones_hoy && <Bloque titulo="Instalaciones hoy" href="/gestion/instalaciones">
      {d.instalaciones_hoy.length ? <ul className={ui.list}>{d.instalaciones_hoy.map((r, i) => <li key={i} className={ui.listItem}>
        <div><p className={ui.listTitle}>{r.titulo}</p><p className={ui.listMeta}>{r.espacio} · {FRACCION[r.fraccion] ?? r.fraccion}</p></div>
        <span className={styles.hora}>{hora(r.inicio)}–{hora(r.fin)}</span>
      </li>)}</ul> : <p className={ui.empty}>Hoy no hay reservas.</p>}
    </Bloque>}

    {d?.eventos && <Bloque titulo="Próximos eventos" href="/gestion/eventos">
      {d.eventos.length ? <ul className={ui.list}>{d.eventos.map(e => <li key={e.id} className={ui.listItem}>
        <div><p className={ui.listTitle}>{e.titulo}</p><p className={ui.listMeta}>{fechaHora(e.inicio)}</p></div>
        <span className={`${ui.badge} ${e.plazas && e.inscritos >= e.plazas ? ui.aviso : ui.neutro}`}>{e.inscritos}{e.plazas ? ` / ${e.plazas} plazas` : ' inscritos'}</span>
      </li>)}</ul> : <p className={ui.empty}>No hay eventos en los próximos 60 días.</p>}
    </Bloque>}

    {d && d.avisos.length > 0 && <Bloque titulo="Avisos para el staff" href="/gestion/avisos">
      <ul className={ui.list}>{d.avisos.map(a => <li key={a.id} className={ui.listItem}>
        <div className={styles.aviso}><p className={ui.listTitle} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Megaphone size={14} aria-hidden style={{ flex: 'none' }} />{a.titulo}</p>{a.cuerpo && <p>{a.cuerpo}</p>}</div>
      </li>)}</ul>
    </Bloque>}

    {accesos.length > 0 && <Bloque titulo="Tus secciones">
      <nav className={styles.accesos} aria-label="Accesos rápidos">{accesos.map(s => <Link key={s.href} href={s.href} className={styles.acceso}>{s.label}</Link>)}</nav>
    </Bloque>}
  </div>;
}
