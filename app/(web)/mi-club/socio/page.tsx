import type { Metadata } from 'next';
import { CircleCheck, Clock, TriangleAlert } from 'lucide-react';
import { ClubMark } from '@/components/club-mark';
import { SolicitarSocio } from '@/components/gestion/portal/socio';
import styles from '@/components/gestion/portal/portal.module.css';
import ui from '@/components/gestion/ui.module.css';
import { crest } from '@/lib/branding';
import { euros, fecha } from '@/lib/gestion/formato';
import { rpc } from '@/lib/gestion/rpc';
import { exigirFamilia } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Socio' };

interface PortalSocio {
  familia: string; socio: boolean; numero_socio: number | null; tutores: string[];
  solicitud: { estado: 'pendiente' | 'aceptada' | 'rechazada'; created_at: string } | null;
  cuotas: { concepto: string; importe_centimos: number; estado: 'pendiente' | 'pagado'; vence: string | null }[];
}

/** Temporada deportiva: de julio a junio. */
function temporada(hoy = new Date()) {
  const y = hoy.getMonth() >= 6 ? hoy.getFullYear() : hoy.getFullYear() - 1;
  return `${y}/${String(y + 1).slice(2)}`;
}

export default async function Socio() {
  await exigirFamilia('/mi-club/socio');
  const { data } = await rpc<PortalSocio>('retuerto_portal_socio');
  if (!data) return <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No hemos podido cargar tus datos de socio. Inténtalo de nuevo.</p>;

  if (!data.socio) return <>
    <div>
      <h1 className={styles.titulo}>Hazte socio</h1>
      <p className={styles.intro}>Ser socio es la forma de apoyar al club durante toda la temporada: ayuda a mantener la cantera, el campo y los desplazamientos.</p>
    </div>
    {data.solicitud?.estado === 'pendiente'
      ? <p className={ui.notice} role="status"><Clock size={18} aria-hidden />Recibimos tu solicitud el {fecha(data.solicitud.created_at)}. El club la revisará y te avisará de la cuota y la forma de pago.</p>
      : <>
        {data.solicitud?.estado === 'rechazada' && <p className={ui.notice}>Tu última solicitud no salió adelante. Si tienes dudas, habla con el club.</p>}
        <p className={styles.legal}>Envía la solicitud y el club te contará la cuota de esta temporada y cómo pagarla. Cuando la acepte, aquí tendrás tu carnet digital.</p>
        <SolicitarSocio />
      </>}
  </>;

  return <>
    <div>
      <h1 className={styles.titulo}>Tu carnet de socio</h1>
      <p className={styles.intro}>Enséñalo desde el móvil cuando el club lo pida.</p>
    </div>
    <article className={styles.carnet} aria-label="Carnet de socio">
      <div className={styles.carnetCabecera}>
        <ClubMark crest={crest?.src ?? null} size={44} />
        <p><strong>SD Retuerto Sport</strong><span>Socio · temporada {temporada()}</span></p>
      </div>
      <p className={styles.carnetNumero}><span>Nº</span>{data.numero_socio ?? '—'}</p>
      <p className={styles.carnetNombre}>{data.familia}</p>
      {data.tutores.length > 0 && <p className={styles.carnetMeta}>{data.tutores.join(' · ')}</p>}
    </article>
    <section className={ui.section} aria-labelledby="cuotas">
      <h2 className={ui.sectionTitle} id="cuotas">Cuotas de socio</h2>
      {data.cuotas.length ? <ul className={ui.list}>{data.cuotas.map((c, i) => <li key={i} className={ui.listItem}>
        <div><p className={ui.listTitle}>{c.concepto}</p><p className={ui.listMeta}>{euros(c.importe_centimos)}{c.vence ? ` · vence el ${fecha(c.vence)}` : ''}</p></div>
        <span className={`${ui.badge} ${c.estado === 'pagado' ? ui.ok : ui.aviso}`}>{c.estado === 'pagado' ? <><CircleCheck size={13} aria-hidden /> Pagada</> : 'Pendiente'}</span>
      </li>)}</ul> : <p className={ui.empty}>No hay cuotas de socio registradas.</p>}
    </section>
  </>;
}
