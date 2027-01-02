import { rpc } from '@/lib/gestion/rpc';

// Foto de un anuncio. Postgres decide si quien la pide puede ver ese anuncio; nunca se guarda en cachés compartidas.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NADA = () => new Response('No encontrada', { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID.test(id)) return NADA();
  const { data, error } = await rpc<string>('retuerto_avisos_imagen', { p_id: id });
  if (error) console.error('[anuncios] imagen no leída:', error.code);
  if (error || !data) return NADA();
  return new Response(Buffer.from(data, 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
}
