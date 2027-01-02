import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Zonas privadas (/gestion y /mi-club): renueva la cookie de sesión de Supabase
// en cada petición y manda a /acceso si no hay sesión. Los roles se comprueban
// después, en el servidor y en Postgres. La web pública no pasa por aquí.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Backend local de desarrollo: la sesión es una cookie de perfil de prueba.
  if (process.env.RETUERTO_PGLITE === '1' && process.env.VERCEL !== '1') {
    return request.cookies.get('retuerto_perfil_local') ? response : aAcceso(request);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response; // Sin configurar: las páginas lo explican.

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: lista => {
        for (const c of lista) request.cookies.set(c.name, c.value);
        response = NextResponse.next({ request });
        for (const c of lista) response.cookies.set(c.name, c.value, c.options);
      },
    },
  });
  // getClaims verifica la firma del JWT y lo renueva si ha caducado.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return aAcceso(request);
  return response;
}

function aAcceso(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) return NextResponse.json({ error: 'Tu sesión ha caducado. Vuelve a entrar.' }, { status: 401 });
  const destino = request.nextUrl.clone();
  destino.pathname = '/acceso';
  destino.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
  return NextResponse.redirect(destino);
}

export const config = {
  // El checkout de Stripe también, para renovar la sesión antes de cobrar (el webhook no), y las fotos de los anuncios.
  matcher: ['/gestion', '/gestion/:path*', '/mi-club', '/mi-club/:path*', '/api/pagos/checkout', '/api/anuncios/imagen/:path*'],
};
