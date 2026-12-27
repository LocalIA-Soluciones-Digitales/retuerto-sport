import 'server-only';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';

// Backend LOCAL de desarrollo: un Postgres en memoria (PGlite) con la réplica
// mínima de la plataforma, TODAS las migraciones y datos ficticios
// (supabase/seed/dev_local.sql). Permite probar el panel y el portal con cada
// perfil sin Supabase y sin tocar datos reales.
//
// Solo con RETUERTO_PGLITE=1 (nunca en Vercel). Los datos viven en memoria del
// proceso: se pierden al reiniciar el servidor.

export const PGLITE_ACTIVO = process.env.RETUERTO_PGLITE === '1' && process.env.VERCEL !== '1';

/** Perfiles de prueba (mismos user_id que dev_local.sql). */
export const PERFILES_LOCALES = [
  { clave: 'admin', uid: '00000000-0000-4000-8000-0000000000d1', email: 'admin@retuerto.local', nombre: 'Administración', detalle: 'Todo menos datos de salud' },
  { clave: 'presidencia', uid: '00000000-0000-4000-8000-0000000000d2', email: 'presidencia@retuerto.local', nombre: 'Presidencia', detalle: 'Contabilidad, socios, patrocinio' },
  { clave: 'tesoreria', uid: '00000000-0000-4000-8000-0000000000d3', email: 'tesoreria@retuerto.local', nombre: 'Tesorería', detalle: 'Cobros, cuotas, contabilidad' },
  { clave: 'secretaria', uid: '00000000-0000-4000-8000-0000000000d4', email: 'secretaria@retuerto.local', nombre: 'Secretaría', detalle: 'Familias, jugadores, documentos, avisos' },
  { clave: 'coordinacion', uid: '00000000-0000-4000-8000-0000000000d5', email: 'coordinacion@retuerto.local', nombre: 'Coordinación', detalle: 'Equipos, instalaciones, material' },
  { clave: 'entrenador', uid: '00000000-0000-4000-8000-0000000000d6', email: 'entrenador@retuerto.local', nombre: 'Entrenador', detalle: 'Sus equipos: plantilla y asistencia' },
  { clave: 'fisio', uid: '00000000-0000-4000-8000-0000000000d7', email: 'fisio@retuerto.local', nombre: 'Fisioterapia', detalle: 'Agenda y fichas clínicas' },
  { clave: 'loteria', uid: '00000000-0000-4000-8000-0000000000d9', email: 'loteria@retuerto.local', nombre: 'Lotería', detalle: 'Sorteos, talonarios y ventas' },
  { clave: 'tienda', uid: '00000000-0000-4000-8000-0000000000da', email: 'tienda@retuerto.local', nombre: 'Tienda y eventos', detalle: 'Pedidos, campus e inscripciones' },
  { clave: 'familia', uid: '00000000-0000-4000-8000-0000000000f1', email: 'familia@retuerto.local', nombre: 'Familia', detalle: 'Portal Mi club' },
] as const;

export type PerfilLocal = (typeof PERFILES_LOCALES)[number];
export const COOKIE_PERFIL = 'retuerto_perfil_local';

const global = globalThis as typeof globalThis & { __retuertoPglite?: Promise<PGlite> };
const raiz = (...p: string[]) => path.join(process.cwd(), 'supabase', ...p);
const leer = (...p: string[]) => readFileSync(raiz(...p), 'utf8');

async function crear(): Promise<PGlite> {
  const { PGlite } = await import('@electric-sql/pglite');
  // Dentro de Next, el `URL` global no es el de Node y PGlite no encuentra sus
  // ficheros: se le pasan ya cargados desde node_modules.
  const dist = path.join(process.cwd(), 'node_modules', '@electric-sql', 'pglite', 'dist');
  const db = await PGlite.create({
    pgliteWasmModule: await WebAssembly.compile(readFileSync(path.join(dist, 'pglite.wasm'))),
    initdbWasmModule: await WebAssembly.compile(readFileSync(path.join(dist, 'initdb.wasm'))),
    fsBundle: new Blob([readFileSync(path.join(dist, 'pglite.data'))]),
  });
  await db.exec(leer('tests', 'platform-stub.sql'));
  for (const f of readdirSync(raiz('migrations')).filter(x => x.endsWith('.sql')).sort()) await db.exec(leer('migrations', f));
  await db.exec(leer('seed', 'retuerto_tenant.sql'));
  await db.exec(leer('seed', 'retuerto_datos_iniciales.sql'));
  if (process.env.RETUERTO_PGLITE_DATOS === 'demo') {
    // Los datos de demostración de producción (demo_panel.sql); su staff no tiene
    // usuario, así que se enlazan los perfiles locales de administración y fisio.
    await db.exec(leer('seed', 'demo_panel.sql'));
    await db.exec(`insert into retuerto.staff (user_id, email, nombre, roles) values ('${PERFILES_LOCALES[0].uid}', '${PERFILES_LOCALES[0].email}', 'Administración (pruebas)', '{admin}');
      update retuerto.staff set user_id = '${PERFILES_LOCALES[6].uid}', email = '${PERFILES_LOCALES[6].email}' where email = 'fisio@demo.retuerto.local';`);
  } else {
    await db.exec(leer('seed', 'dev_local.sql'));
  }
  console.warn('[pglite] Backend LOCAL en memoria activo (RETUERTO_PGLITE=1). Datos ficticios. No usar en producción.');
  return db;
}

// Si cambia una migración o un seed, la base local se vuelve a crear (sin reiniciar el servidor).
const huella = () => ['migrations', 'seed'].flatMap(d => readdirSync(raiz(d)).map(f => `${d}/${f}:${statSync(raiz(d, f)).mtimeMs}`)).join('|');
const estado = globalThis as typeof globalThis & { __retuertoHuella?: string };

function obtener(): Promise<PGlite> {
  const h = huella();
  if (estado.__retuertoHuella !== h) {
    estado.__retuertoHuella = h;
    global.__retuertoPglite = undefined;
  }
  global.__retuertoPglite ??= crear().catch(error => {
    global.__retuertoPglite = undefined;
    estado.__retuertoHuella = undefined;
    throw error;
  });
  return global.__retuertoPglite;
}

export interface RpcResult<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

/**
 * Ejecuta una RPC como lo haría PostgREST: argumentos con nombre, resultado en
 * `data` y error con `message` y `code` (SQLSTATE).
 */
export async function rpcLocal<T>(fn: string, args: Record<string, unknown>, perfil: PerfilLocal | null, rol: 'authenticated' | 'service_role' = 'authenticated'): Promise<RpcResult<T>> {
  const db = await obtener();
  const nombres = Object.keys(args);
  const valores = nombres.map(k => {
    const v = args[k];
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v;
  });
  const lista = nombres.map((k, i) => `${k.replace(/[^a-z_]/g, '')} => $${i + 1}`).join(', ');
  try {
    return await db.transaction(async tx => {
      if (rol === 'authenticated') {
        if (!perfil) throw Object.assign(new Error('Sin sesión'), { code: '42501' });
        await tx.exec(`set local test.uid = '${perfil.uid}'; set local test.email = '${perfil.email}'; set local role authenticated;`);
      } else {
        await tx.exec('set local role service_role;');
      }
      const { rows } = await tx.query<{ r: T }>(`select public.${fn.replace(/[^a-z_]/g, '')}(${lista}) as r`, valores);
      return { data: rows[0]?.r ?? null, error: null };
    });
  } catch (e) {
    const err = e as { message: string; code?: string };
    return { data: null, error: { message: err.message, code: err.code } };
  }
}
