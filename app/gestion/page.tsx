import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Megaphone, TriangleAlert } from 'lucide-react';
import { GraficoMeses, type Mes } from '@/components/gestion/economia/graficos';
import { ocupacionDia, porcentaje, sumar } from '@/components/gestion/fisio/metricas';
import type { Agenda } from '@/components/gestion/fisio/tipos';
import { Atencion, BarraEstados, BarrasDias, LineaTiempo, Sparkline, type Alerta } from '@/components/gestion/inicio/graficos';
import styles from '@/components/gestion/inicio/inicio.module.css';
import ui from '@/components/gestion/ui.module.css';
import { diasSemana, enMadrid } from '@/lib/gestion/calendario';
import { euros, fechaCorta, fechaHora, lunesDe } from '@/lib/gestion/formato';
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

const FRACCION: Record<string, string> = { completo: 'Campo entero', mitad_1: 'Mitad A', mitad_2: 'Mitad B' };
const INICIAL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function Area({ titulo, href, enlace = 'Abrir', ancho, children }: { titulo: string; href?: string; enlace?: string; ancho?: boolean; children: React.ReactNode }) {
  return <section className={styles.area} data-ancho={ancho || undefined}>
    <h2 className={styles.areaTitulo}>{titulo}{href && <Link href={href}>{enlace} <ArrowRight size={13} aria-hidden /></Link>}</h2>
    {children}
  </section>;
}

function Dato({ label, valor, nota, href, alerta }: { label: string; valor: React.ReactNode; nota?: React.ReactNode; href?: string; alerta?: boolean }) {
  const c = <><span className={styles.datoLabel}>{label}</span><strong className={styles.datoValor} data-alerta={alerta || undefined}>{valor}</strong>{nota && <span className={styles.datoNota}>{nota}</span>}</>;
  return href ? <Link href={href} className={`${styles.dato} ${styles.datoLink}`}>{c}</Link> : <div className={styles.dato}>{c}</div>;
}

type Props = { searchParams: Promise<{ aviso?: string }> };

export default async function Inicio({ searchParams }: Props) {
  const sesion = await exigirSeccion('/gestion');
  const { aviso } = await searchParams;
  const { data: d, error } = await rpc<Inicio>('retuerto_panel_inicio');
  const nombre = (sesion.staff?.nombre ?? sesion.email).split(/[ (]/)[0];
  const accesos = seccionesVisibles(sesion.roles).filter(s => s.href !== '/gestion');
  const hoy = d?.hoy ?? '';
  const lunes = hoy ? lunesDe(hoy) : '';
  const semana = lunes ? diasSemana(lunes) : [];

  // Series para los gráficos (solo si el rol ve esa área).
  const [conta, agenda] = await Promise.all([
    d?.economia ? rpc<{ meses: Mes[] }>('retuerto_contabilidad_resumen', { p_temporada: d.temporada }) : Promise.resolve({ data: null }),
    d?.fisio && lunes ? rpc<Agenda>('retuerto_fisio_agenda', { p_desde: lunes, p_hasta: semana[6] }) : Promise.resolve({ data: null }),
  ]);

  // Economía: saldo al cierre de cada mes de la temporada (hacia atrás desde el saldo actual).
  const mesActual = hoy.slice(0, 7);
  const meses = (conta.data?.meses ?? []).filter(m => m.mes <= mesActual);
  const saldos: number[] = [];
  if (d?.economia && meses.length) {
    let s = d.economia.saldo_centimos;
    for (let i = meses.length - 1; i >= 0; i--) { saldos.unshift(s); s -= meses[i]!.ingresos - meses[i]!.gastos; }
    saldos.unshift(s);
  }
  const resultado = d?.economia ? d.economia.ingresos_temporada - d.economia.gastos_temporada : 0;
  const maxTemporada = d?.economia ? Math.max(1, d.economia.ingresos_temporada, d.economia.gastos_temporada) : 1;

  // Fisio: citas y ocupación de la semana.
  const fisios = new Set((agenda.data?.fisios ?? []).map(f => f.id));
  const ocup = agenda.data ? semana.map(dia => ocupacionDia(dia, agenda.data!, fisios)) : [];
  const ocupSemana = ocup.length ? porcentaje(sumar(ocup)) : null;

  const alertas: Alerta[] = [];
  if (d?.economia) alertas.push({ estado: 'critico', valor: d.economia.vencido_centimos, texto: `${euros(d.economia.vencido_centimos)} en cuotas vencidas`, detalle: 'Cargos con la fecha de pago pasada', href: '/gestion/cobros?tab=familias' });
  if (d?.secretaria) {
    alertas.push({ estado: 'critico', valor: d.secretaria.certificados_caducados, texto: `${d.secretaria.certificados_caducados} certificados de delitos sexuales sin vigencia`, detalle: 'Staff y voluntariado que trabaja con menores', href: '/gestion/usuarios' });
    alertas.push({ estado: 'critico', valor: d.secretaria.documentos_caducados, texto: `${d.secretaria.documentos_caducados} ${d.secretaria.documentos_caducados === 1 ? 'documento caducado' : 'documentos caducados'}`, href: '/gestion/documentos' });
    alertas.push({ estado: 'aviso', valor: d.secretaria.documentos_por_caducar, texto: `${d.secretaria.documentos_por_caducar} documentos caducan en 30 días`, href: '/gestion/documentos' });
  }
  if (d?.fisio) alertas.push({ estado: 'serio', valor: d.fisio.pendientes, texto: `${d.fisio.pendientes} ${d.fisio.pendientes === 1 ? 'cita' : 'citas'} de fisio por confirmar`, detalle: 'Pedidas por las familias desde Mi club', href: '/gestion/fisio' });
  if (d?.tienda) alertas.push({ estado: 'serio', valor: d.tienda.por_preparar, texto: `${d.tienda.por_preparar} ${d.tienda.por_preparar === 1 ? 'pedido pagado' : 'pedidos pagados'} por preparar`, href: '/gestion/tienda' });

  // Instalaciones de hoy agrupadas por espacio.
  const espacios = new Map<string, { titulo: string; ini: number; fin: number; detalle?: string; mitad?: 0 | 1 | null }[]>();
  for (const r of d?.instalaciones_hoy ?? []) {
    espacios.set(r.espacio, [...(espacios.get(r.espacio) ?? []), {
      titulo: r.titulo, ini: enMadrid(r.inicio).min, fin: enMadrid(r.fin).min, detalle: FRACCION[r.fraccion],
      mitad: r.fraccion === 'mitad_1' ? 0 : r.fraccion === 'mitad_2' ? 1 : null,
    }]);
  }
  const ahora = enMadrid(new Date().toISOString()).min;

  return <div className={ui.page}>
    <header className={ui.head}>
      <div>
        <h1 className={styles.saludo}>Hola, {nombre}</h1>
        {d && <p className={ui.sub}>{fechaCorta(d.hoy)} · Temporada {d.temporada.replace('-', '/')}</p>}
      </div>
    </header>

    {aviso === 'sin-permiso' && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No tienes acceso a esa sección. Si lo necesitas, pide a administración que te añada el rol.</p>}
    {error && <p className={ui.alert} role="alert">{mensajeError(error)}</p>}

    {d && alertas.length > 0 && <Area titulo="Necesita atención" ancho><Atencion alertas={alertas} /></Area>}

    <div className={styles.rejilla}>
      {d?.economia && <Area titulo="Economía" href="/gestion/contabilidad" enlace="Contabilidad" ancho>
        <div className={styles.economia}>
          <div className={styles.heroTile}>
            <span className={styles.datoLabel}>Saldo en cuentas</span>
            <strong className={styles.heroValor}>{euros(d.economia.saldo_centimos)}</strong>
            <span className={styles.delta}>
              {resultado >= 0 ? <ArrowUpRight size={15} aria-hidden /> : <ArrowDownRight size={15} aria-hidden />}
              {resultado >= 0 ? '+' : ''}{euros(resultado)} desde julio
            </span>
            <Sparkline valores={saldos} etiqueta={`Evolución del saldo esta temporada: de ${euros(saldos[0] ?? 0)} a ${euros(d.economia.saldo_centimos)}`} />
          </div>
          <div className={styles.datos}>
            <Dato label="Pendiente de cobro" valor={euros(d.economia.pendiente_centimos)} href="/gestion/cobros"
              nota={d.economia.pendiente_centimos > 0 ? <span className={styles.cobroBarra} role="img" aria-label={`${euros(d.economia.vencido_centimos)} vencido de ${euros(d.economia.pendiente_centimos)}`}>
                <i data-estado="critico" style={{ flexGrow: d.economia.vencido_centimos }} />
                <i data-estado="resto" style={{ flexGrow: d.economia.pendiente_centimos - d.economia.vencido_centimos }} />
              </span> : 'Nada pendiente'} />
            <Dato label="Vencido" valor={euros(d.economia.vencido_centimos)} alerta={d.economia.vencido_centimos > 0} nota="Cargos con fecha pasada" href="/gestion/cobros?tab=familias" />
            <div className={styles.dato}>
              <span className={styles.datoLabel}>Temporada</span>
              <div className={styles.comparar}>
                <span>Ingresos</span><span className={styles.compararPista}><i data-serie="1" style={{ width: `${(d.economia.ingresos_temporada / maxTemporada) * 100}%` }} /></span><b>{euros(d.economia.ingresos_temporada)}</b>
                <span>Gastos</span><span className={styles.compararPista}><i data-serie="2" style={{ width: `${(d.economia.gastos_temporada / maxTemporada) * 100}%` }} /></span><b>{euros(d.economia.gastos_temporada)}</b>
              </div>
              <span className={styles.datoNota}>Resultado <b className={styles.resultado}>{euros(resultado)}</b></span>
            </div>
          </div>
        </div>
        {meses.length > 0 && <div className={styles.grafico}><h3>Ingresos y gastos por mes</h3><GraficoMeses meses={meses} /></div>}
      </Area>}

      {d?.fisio && <Area titulo="Fisioterapia" href="/gestion/fisio" enlace="Agenda">
        <div className={styles.datos3}>
          <Dato label="Citas hoy" valor={d.fisio.citas_hoy} href="/gestion/fisio" />
          <Dato label="Por confirmar" valor={d.fisio.pendientes} alerta={d.fisio.pendientes > 0} href="/gestion/fisio" />
          <Dato label="No aptos" valor={d.fisio.lesionados} nota="Lesión o recuperación" href="/gestion/fisio/lesiones" />
        </div>
        {agenda.data && <div className={styles.grafico}>
          <h3>Citas esta semana{ocupSemana != null && <small>{Math.round(ocupSemana * 100)} % del horario ocupado</small>}</h3>
          <BarrasDias hoy={hoy} dias={semana.map((dia, i) => {
            const p = ocup[i] ? porcentaje(ocup[i]!) : null;
            return { dia, etiqueta: `${INICIAL[i]} ${Number(dia.slice(8))}`, valor: ocup[i]?.citas ?? 0, nota: p != null ? `${Math.round(p * 100)} % ocupado` : 'Sin horario' };
          })} />
        </div>}
      </Area>}

      {d?.secretaria && <Area titulo="Secretaría" href="/gestion/documentos" enlace="Documentación">
        <div className={styles.datos3}>
          <Dato label="Jugadores" valor={d.secretaria.jugadores} nota="activos" href="/gestion/jugadores" />
          <Dato label="Familias" valor={d.secretaria.familias} href="/gestion/familias" />
          <Dato label="Certificados" valor={d.secretaria.certificados_caducados} alerta={d.secretaria.certificados_caducados > 0} nota="sin vigencia" href="/gestion/usuarios" />
        </div>
        <div className={styles.grafico}>
          <h3>Estado de la documentación</h3>
          <BarraEstados vacio="Toda la documentación está en regla." partes={[
            { estado: 'critico', etiqueta: 'Caducados', valor: d.secretaria.documentos_caducados, href: '/gestion/documentos' },
            { estado: 'aviso', etiqueta: 'Caducan en 30 días', valor: d.secretaria.documentos_por_caducar, href: '/gestion/documentos' },
            { estado: 'serio', etiqueta: 'Sin entregar o rechazados', valor: d.secretaria.documentos_pendientes, href: '/gestion/documentos' },
          ]} />
        </div>
      </Area>}

      {d?.loteria && d.loteria.length > 0 && <Area titulo="Lotería" href="/gestion/loteria">
        <div className={styles.loterias}>{d.loteria.map(s => {
          const pct = s.total ? Math.min(100, Math.round((s.comprometidas / s.total) * 100)) : 0;
          return <div key={s.id} className={styles.loteria}>
            <div className={styles.loteriaCab}><strong>{s.nombre}</strong><span className={styles.loteriaPct}>{pct} %</span></div>
            <span className={styles.medidor} role="meter" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.comprometidas} aria-label={`${s.nombre}: ${s.comprometidas} de ${s.total}`}><i style={{ width: `${pct}%` }} /></span>
            <span className={styles.datoNota}>{s.comprometidas.toLocaleString('es-ES')} de {s.total.toLocaleString('es-ES')} vendidas o en talonarios · quedan {(s.total - s.comprometidas).toLocaleString('es-ES')}</span>
          </div>;
        })}</div>
      </Area>}

      {d?.tienda && <Area titulo="Tienda" href="/gestion/tienda">
        <div className={styles.datos3}>
          <Dato label="Por preparar" valor={d.tienda.por_preparar} alerta={d.tienda.por_preparar > 0} nota="Pagados" href="/gestion/tienda" />
          <Dato label="Sin pagar" valor={d.tienda.sin_pagar} href="/gestion/tienda" />
        </div>
      </Area>}

      {d?.instalaciones_hoy && <Area titulo="Instalaciones hoy" href="/gestion/instalaciones" enlace="Calendario">
        {espacios.size ? <LineaTiempo ahora={ahora} filas={[...espacios].map(([espacio, bloques]) => ({ espacio, bloques }))} />
          : <p className={ui.empty}>Hoy no hay reservas.</p>}
      </Area>}

      {d?.eventos && <Area titulo="Próximos eventos" href="/gestion/eventos">
        {d.eventos.length ? <ul className={styles.eventos}>{d.eventos.map(e => {
          const pct = e.plazas ? Math.min(100, Math.round((e.inscritos / e.plazas) * 100)) : null;
          return <li key={e.id}>
            <div className={styles.eventoCab}><strong>{e.titulo}</strong><span>{fechaHora(e.inicio)}</span></div>
            {pct != null ? <>
              <span className={styles.medidor} role="meter" aria-valuemin={0} aria-valuemax={e.plazas!} aria-valuenow={e.inscritos} aria-label={`${e.inscritos} de ${e.plazas} plazas`}><i style={{ width: `${pct}%` }} /></span>
              <span className={styles.datoNota}>{e.inscritos} de {e.plazas} plazas{pct >= 100 ? ' · completo' : ''}</span>
            </> : <span className={styles.datoNota}>{e.inscritos} inscritos · sin límite de plazas</span>}
          </li>;
        })}</ul> : <p className={ui.empty}>No hay eventos en los próximos 60 días.</p>}
      </Area>}

      {d && d.avisos.length > 0 && <Area titulo="Avisos para el staff" href="/gestion/avisos">
        <ul className={ui.list}>{d.avisos.map(a => <li key={a.id} className={ui.listItem}>
          <div className={styles.aviso}><p className={ui.listTitle} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Megaphone size={14} aria-hidden style={{ flex: 'none' }} />{a.titulo}</p>{a.cuerpo && <p>{a.cuerpo}</p>}</div>
        </li>)}</ul>
      </Area>}
    </div>

    {accesos.length > 0 && <Area titulo="Tus secciones" ancho>
      <nav className={styles.accesos} aria-label="Accesos rápidos">{accesos.map(s => <Link key={s.href} href={s.href} className={styles.acceso}>{s.label}<ArrowRight size={14} aria-hidden /></Link>)}</nav>
    </Area>}
  </div>;
}
