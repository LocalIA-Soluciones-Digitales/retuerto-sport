import 'server-only';
import type { RpcResult } from './rpc';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sirve una foto guardada en la base de datos (JPEG en base64), o un 404 si no existe o no se puede ver. */
export async function respuestaFoto(id: string, leer: (id: string) => Promise<RpcResult<string>>, cache: string): Promise<Response> {
  const { data, error } = ID.test(id) ? await leer(id) : { data: null, error: null };
  if (error) console.error('[fotos] no leída:', error.code);
  if (!data) return new Response('No encontrada', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(Buffer.from(data, 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': cache } });
}
