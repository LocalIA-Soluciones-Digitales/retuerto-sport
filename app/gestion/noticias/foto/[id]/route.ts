import { respuestaFoto } from '@/lib/gestion/foto-respuesta';
import { rpc } from '@/lib/gestion/rpc';

// Foto de una noticia para el panel, también la de un borrador. Postgres comprueba el permiso.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return respuestaFoto((await params).id, p_id => rpc<string>('retuerto_noticias_foto', { p_id }), 'private, max-age=86400');
}
