import { notFound } from 'next/navigation';
import { InicioPanel } from '@/components/gestion/portal/inicio-panel';
import { JugadoresPanel } from '@/components/gestion/portal/jugadores-panel';
import { SocioPanel } from '@/components/gestion/portal/socio-panel';
import { FisioPanel } from '@/components/gestion/portal/fisio';
import { PagarPendientes } from '@/components/gestion/portal/pagos';
import { CompraLoteria, type Sorteo } from '@/components/gestion/portal/loteria';
import { TarjetaEvento, type Evento, type Inscripcion } from '@/components/gestion/portal/eventos';
import { Tienda, type Producto } from '@/components/gestion/portal/tienda';
import type { InicioPortal, CargoPortal } from '@/components/gestion/portal/datos';
import type { Match } from '@/lib/models';
import { diaMadrid, sumarDias, madridAIso, euros, fecha } from '@/lib/gestion/formato';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';

// Datos íntegramente ficticios, sin cookies, sesiones, Supabase ni RPC.
export default async function Demo({ params, searchParams }: { params: Promise<{ seccion?: string[] }>; searchParams: Promise<{ vista?: string; jugador?: string; dia?: string }> }) {
  if (process.env.RETUERTO_PORTAL_DEMO !== '1') notFound();
  const { seccion = [] } = await params;
  const { vista, jugador, dia: diaSeleccionado } = await searchParams;
  if (seccion.length > 1) notFound();
  const hoy = diaMadrid();
  const dia = (n: number) => sumarDias(hoy, n);
  const iso = (n: number, hora: string) => madridAIso(dia(n) + 'T' + hora);
  const cita = { id: 'demo-cita', inicio: iso(2, '18:00'), fin: iso(2, '18:30'), estado: 'confirmada', jugador: 'Alex', tipo: 'Tratamiento', fisio: 'Fisio de ejemplo', motivo: null };
  const cargos: CargoPortal[] = [
    { id: 'demo-cuota', concepto: 'Cuota mensual · Alex', origen: 'cuota', importe_centimos: 4500, vence: dia(5), estado: 'pendiente', metodo: null, pagado_at: null, jugador: 'Alex' },
    { id: 'demo-evento', concepto: 'Inscripción campus · Dani', origen: 'evento', importe_centimos: 2500, vence: dia(8), estado: 'pendiente', metodo: null, pagado_at: null, jugador: 'Dani' },
    { id: 'demo-pagado', concepto: 'Cuota de socio', origen: 'socio', importe_centimos: 6000, vence: null, estado: 'pagado', metodo: 'transferencia', pagado_at: dia(-12), jugador: null },
  ];
  const datos: InicioPortal = {
    familia: { id: 'demo-familia', nombre: 'Familia de ejemplo', socio: true, numero_socio: 128 },
    jugadores: [
      { id: 'demo-alex', nombre: 'Alex', apellidos: 'Ejemplo', dorsal: 7, equipo: 'Infantil A', equipo_slug: 'demo-infantil', estado_medico: 'recuperacion', documentos: [
        { tipo: 'licencia', estado: 'validado', caduca: dia(180) }, { tipo: 'reconocimiento_medico', estado: 'validado', caduca: dia(120) },
      ] },
      { id: 'demo-dani', nombre: 'Dani', apellidos: 'Ejemplo', dorsal: 10, equipo: 'Alevín B', equipo_slug: 'demo-alevin', estado_medico: 'apto', documentos: [
        { tipo: 'licencia', estado: 'validado', caduca: dia(180) }, { tipo: 'autorizacion_imagen', estado: 'pendiente', caduca: null },
      ] },
    ],
    pendiente_centimos: 7000,
    proximas_citas: [cita],
    avisos: [
      { id: 'demo-aviso', titulo: 'Recordatorio de entrenamientos', cuerpo: 'Traed ropa de abrigo y una botella de agua a los entrenamientos de esta semana.', fijado: true, equipo: 'Todo el club', created_at: iso(-1, '12:00') },
      { id: 'demo-aviso2', titulo: 'Inscripciones abiertas', cuerpo: 'Ya puedes consultar el campus deportivo en Eventos.', fijado: false, equipo: null, created_at: iso(-2, '10:00') },
    ],
    notificaciones: [
      { id: 'demo-notif', titulo: 'Cita de fisio confirmada', cuerpo: 'Alex tiene una cita de ejemplo esta semana.', enlace: '/mi-club-demo/fisio', leida: false, created_at: iso(-1, '17:00') },
      { id: 'demo-notif2', titulo: 'Nueva cuota disponible', cuerpo: 'Consulta los importes de demostración en Pagos.', enlace: '/mi-club-demo/pagos', leida: false, created_at: iso(-2, '09:00') },
    ],
  };
  const matches: Match[] = [
    { id: 'demo-partido-1', teamId: 'demo-infantil', competitionId: 'demo', round: 15, date: iso(5, '11:30'), home: 'Retuerto Sport', away: 'Barakaldo', clubSide: 'home', venue: 'Ibarreta', status: 'scheduled', source: 'demo', updatedAt: iso(-1, '12:00'), confirmation: 'confirmed' },
    { id: 'demo-partido-2', teamId: 'demo-alevin', competitionId: 'demo', round: 15, date: iso(6, '10:00'), home: 'Gurutzeta', away: 'Retuerto Sport', clubSide: 'away', venue: 'Campo de ejemplo', status: 'scheduled', source: 'demo', updatedAt: iso(-1, '12:00'), confirmation: 'confirmed' },
  ];
  const jugadores = datos.jugadores.map(j => ({ id: j.id, nombre: j.nombre }));
  const evento: Evento = { id: 'demo-campus', titulo: 'Campus de fútbol', descripcion: 'Entrenamientos, juegos y convivencia para la cantera.', tipo: 'campus', inicio: iso(14, '09:30'), fin: iso(18, '13:00'), lugar: 'Ibarreta', precio_centimos: 2500, plazas: 30, ocupadas: 18, abierta: true, equipo_ids: [] };
  const convivencia: Evento = { ...evento, id: "demo-convivencia", titulo: "Jornada de convivencia", descripcion: "Actividad de ejemplo para las familias y jugadores.", tipo: "evento", inicio: iso(4, "11:00"), fin: iso(4, "13:00"), precio_centimos: 0, plazas: null, ocupadas: 1, abierta: false };
  const inscripciones: Inscripcion[] = [{ id: "demo-inscripcion", evento_id: convivencia.id, jugador_id: jugadores[0]!.id, jugador: jugadores[0]!.nombre, estado: "confirmada" }];
  const sorteo: Sorteo = { id: 'demo-loteria', nombre: 'Sorteo de ejemplo', numero: '52814', fecha_sorteo: dia(30), formato: 'participacion', precio_centimos: 500, juega_centimos: 400, max_por_compra: 10, disponibles: 48 };
  const productos: Producto[] = [
    { id: 'demo-camiseta', nombre: 'Camiseta de entrenamiento', descripcion: 'Equipación de entrenamiento del club.', precio_centimos: 1800, tallas: ['XS','S','M','L','XL'], personalizable: true, agotado: false },
    { id: 'demo-sudadera', nombre: 'Sudadera', descripcion: 'Ropa deportiva para los días de frío.', precio_centimos: 3200, tallas: ['XS','S','M','L'], personalizable: false, agotado: false },
    { id: 'demo-bufanda', nombre: 'Bufanda Retuerto', descripcion: 'Lleva los colores del club.', precio_centimos: 1200, tallas: [], personalizable: false, agotado: false },
  ];
  const titulo = (nombre: string, intro: string) => <div><h1 className={styles.titulo}>{nombre}</h1><p className={styles.intro}>{intro}</p></div>;
  switch (seccion[0]) {
    case undefined: return <InicioPanel tutor="Patricia" datos={datos} pagos={{ cargos }} matches={matches} loteria={{ sorteos: [sorteo], pedidos: [] }} eventos={{ eventos: [evento, convivencia], inscripciones }} jugadorId={jugador} diaSeleccionado={diaSeleccionado} demo />;
    case 'jugadores': return <JugadoresPanel inicio={datos} pagos={{ cargos }} matches={matches} demo />;
    case 'socio': return <SocioPanel data={{ familia: datos.familia.nombre, socio: true, numero_socio: 128, tutores: ['Patricia Ejemplo'], solicitud: null, cuotas: [{ concepto: 'Cuota anual de socio', importe_centimos: 6000, estado: 'pagado', vence: null }] }} />;
    case 'fisio': return <FisioPanel vistaInicial={vista === 'citas' ? 'citas' : 'reservar'} jugadores={jugadores} tipos={[{ id: 'demo-tratamiento', nombre: 'Tratamiento', minutos: 30, precio_centimos: null }, { id: 'demo-valoracion', nombre: 'Valoración', minutos: 20, precio_centimos: null }]} diasMax={14} estados={[{ id: 'demo-alex', activas: 1, proxima: cita.inicio, faltas: 0 }]} maxActivas={1} citas={[cita]} horasCancelacion={12} demo />;
    case 'pagos': return <>
      {titulo('Pagos', 'Cuotas, lotería, tienda, eventos y fisio: todo lo pendiente en un solo sitio.')}
      <PagarPendientes cargos={cargos.filter(c => c.estado === 'pendiente')} instrucciones="Estas son cuotas ficticias. No realices transferencias ni pagos reales." demo />
      <section className={ui.section}><h2 className={ui.sectionTitle}>Pagos hechos</h2><ul className={ui.list}>{cargos.filter(c => c.estado === 'pagado').map(c => <li key={c.id} className={ui.listItem}><div><p className={ui.listTitle}>{c.concepto}</p><p className={ui.listMeta}>{fecha(c.pagado_at)} · Transferencia</p></div><strong>{euros(c.importe_centimos)}</strong></li>)}</ul></section>
    </>;
    case 'loteria': return <>{titulo('Lotería del club', 'Prueba cómo se reservan participaciones a nombre de cada persona.')}<div className={styles.tarjetas}><CompraLoteria sorteo={sorteo} personas={['Patricia', 'Alex', 'Dani']} demo /></div></>;
    case 'eventos': return <>{titulo('Eventos y campus', 'Torneos, campus y actividades del club. Inscribe a cada jugador por separado.')}<div className={styles.tarjetas}>{[convivencia, evento].map(e => <TarjetaEvento key={e.id} evento={e} jugadores={jugadores} inscripciones={inscripciones} demo />)}</div></>;
    case 'tienda': return <>{titulo('Tienda del club', 'Equipación y ropa del club. Prueba a añadir productos al carrito.')}<Tienda productos={productos} jugadores={jugadores} demo /></>;
    default: notFound();
  }
}
