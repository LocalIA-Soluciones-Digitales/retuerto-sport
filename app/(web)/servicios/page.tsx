import { ServiceList } from '../../../components/services';
import { SERVICIOS } from '../../../lib/servicios';
import { pageMetadata } from '../../../lib/site';

export const metadata = pageMetadata({ title: 'Servicios', description: 'Fisioterapia, lotería, socios, campus, equipación e inscripciones del SD Retuerto Sport.', path: '/servicios' });

export default function Servicios() {
  return <>
    <div className="page-intro"><div><h1>Servicios</h1><p>Reservas, equipación, inscripciones y mucho más. Accede a cada servicio directamente o consulta cómo funciona. Los servicios con llave se gestionan desde Mi club.</p></div></div>
    <ServiceList servicios={SERVICIOS} />
  </>;
}
