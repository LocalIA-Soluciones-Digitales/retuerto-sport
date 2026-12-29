import { ServiceList } from '../../../components/services';
import { SERVICIOS } from '../../../lib/servicios';
import { pageMetadata } from '../../../lib/site';

export const metadata = pageMetadata({ title: 'Servicios', description: 'Fisioterapia, lotería, socios, campus, equipación e inscripciones del SD Retuerto Sport.', path: '/servicios' });

export default function Servicios() {
  return <>
    <div className="page-intro"><div><h1>Servicios</h1><p>Lo que el club ofrece a sus familias y aficionados. Toca uno para ver cómo funciona; lo marcado con la llave se hace desde Mi club con tu email.</p></div></div>
    <ServiceList servicios={SERVICIOS} />
  </>;
}
