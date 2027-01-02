import { respuestaFoto } from '@/lib/gestion/foto-respuesta';
import { rpcServicio } from '@/lib/gestion/rpc';

// Foto pública de una noticia publicada. Una hora en caché: al quitarla deja de verse pronto.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return respuestaFoto((await params).id, p_id => rpcServicio<string>('retuerto_servicio_noticia_foto', { p_id }), 'public, max-age=3600, s-maxage=3600');
}
