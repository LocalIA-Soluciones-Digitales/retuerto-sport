import { notFound } from 'next/navigation';
import { ServicePage } from '../../../../components/services';
import { SERVICIOS, servicio } from '../../../../lib/servicios';
import { pageMetadata } from '../../../../lib/site';

type Props = { params: Promise<{ servicio: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return SERVICIOS.map(s => ({ servicio: s.slug }));
}
export async function generateMetadata({ params }: Props) {
  const s = servicio((await params).servicio);
  if (!s) notFound();
  return pageMetadata({ title: s.titulo, description: s.resumen, path: `/servicios/${s.slug}` });
}

export default async function Servicio({ params }: Props) {
  const s = servicio((await params).servicio);
  if (!s) notFound();
  return <ServicePage servicio={s} otros={SERVICIOS.filter(o => o.slug !== s.slug)} />;
}
