import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createHash, timingSafeEqual } from 'node:crypto';
export function pushStore() {
  const url = process.env.RETUERTO_PUSH_DB_URL;
  const key = process.env.RETUERTO_PUSH_DB_SERVICE_KEY;
  if (process.env.RETUERTO_PUSH_ENABLED !== '1' || !url || !key || !process.env.RETUERTO_PUSH_PUBLIC_KEY || !process.env.RETUERTO_PUSH_PRIVATE_KEY) return null;
  return createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}});
}
export const hash = (v: string) => createHash('sha256').update(v).digest('hex');
export const validSecret = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
