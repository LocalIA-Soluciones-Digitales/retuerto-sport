import Link from 'next/link';
export default function NotFound() {
  return <div className="page-intro"><h1>Página no encontrada</h1><p>La página que buscas no está disponible.</p><Link className="back" href="/">Volver a Inicio</Link></div>;
}
