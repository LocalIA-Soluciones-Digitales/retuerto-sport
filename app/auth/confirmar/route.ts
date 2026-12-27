import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseUsuario } from '@/lib/gestion/supabase';

export const dynamic = 'force-dynamic';

/**
 * Vuelta del enlace de acceso enviado por email. Admite los dos formatos de
 * Supabase: ?code= (PKCE) y ?token_hash=&type= (plantilla de email propia).
 * Solo redirige dentro de /gestion o /mi-club (sin redirecciones abiertas).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = url.searchParams.get('next') ?? '';
  const destino = /^\/(gestion|mi-club)(\/[\w/-]*)?$/.test(next) ? next : '/acceso/entrar';
  const supabase = await supabaseUsuario();
  if (!supabase) return NextResponse.redirect(new URL('/acceso?error=configuracion', url));

  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error('Enlace incompleto') };

  return NextResponse.redirect(new URL(error ? '/acceso?error=enlace' : destino, url));
}
