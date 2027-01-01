import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const supabaseConfigurado = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Cliente con la sesión del usuario (cookie httpOnly gestionada por @supabase/ssr). */
export async function supabaseUsuario() {
  if (!supabaseConfigurado()) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: lista => {
        try {
          for (const c of lista) store.set(c.name, c.value, c.options);
        } catch {
          // En Server Components no se pueden escribir cookies: lo hace proxy.ts.
        }
      },
    },
  });
}

/**
 * Cliente sin sesión para pedir correos de acceso. Con el flujo «implicit» el enlace se puede abrir
 * en otro móvil u ordenador (con PKCE solo vale en el navegador que lo pidió). Vuelve a /acceso/bienvenida.
 */
export function supabaseCorreo(): SupabaseClient | null {
  if (!supabaseConfigurado()) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/**
 * Cliente service_role (salta RLS). SOLO lo usan el webhook de Stripe, los
 * avisos al móvil (lib/avisos) y las solicitudes de acceso. null si falta la variable: ambos quedan desactivados.
 */
export function supabaseServicio(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
