import { respuestaFoto } from '@/lib/gestion/foto-respuesta';
import { rpc } from '@/lib/gestion/rpc';

// Foto de un anuncio. Postgres decide si quien la pide puede ver ese anuncio; nunca se guarda en cachés compartidas.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return respuestaFoto((await params).id, p_id => rpc<string>('retuerto_avisos_imagen', { p_id }), 'private, max-age=86400');
}
