// Utilidades de los tests de base de datos: un Postgres en memoria (PGlite) con
// la réplica mínima de la plataforma, TODAS las migraciones en orden, los datos
// iniciales y, si se pide, los datos ficticios de dev_local.sql.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

export const SUPABASE = path.resolve(import.meta.dirname, '..', 'supabase');
export const read = (rel: string) => readFileSync(path.join(SUPABASE, rel), 'utf8');
export const MIGRACIONES = readdirSync(path.join(SUPABASE, 'migrations')).filter(f => f.endsWith('.sql')).sort();
export const REVERSIONES = readdirSync(path.join(SUPABASE, 'rollback')).filter(f => f.endsWith('.down.sql')).sort().reverse();

/** user_id de los perfiles de dev_local.sql */
export const U = {
  admin: '00000000-0000-4000-8000-0000000000d1',
  presidencia: '00000000-0000-4000-8000-0000000000d2',
  tesoreria: '00000000-0000-4000-8000-0000000000d3',
  secretaria: '00000000-0000-4000-8000-0000000000d4',
  coordinacion: '00000000-0000-4000-8000-0000000000d5',
  entrenador: '00000000-0000-4000-8000-0000000000d6',
  fisio: '00000000-0000-4000-8000-0000000000d7',
  fisio2: '00000000-0000-4000-8000-0000000000d8',
  loteria: '00000000-0000-4000-8000-0000000000d9',
  tienda: '00000000-0000-4000-8000-0000000000da',
  familia: '00000000-0000-4000-8000-0000000000f1',
  extrano: '00000000-0000-4000-8000-0000000000ee',
} as const;

export const EMAIL: Record<keyof typeof U, string> = {
  admin: 'admin@retuerto.local', presidencia: 'presidencia@retuerto.local', tesoreria: 'tesoreria@retuerto.local',
  secretaria: 'secretaria@retuerto.local', coordinacion: 'coordinacion@retuerto.local', entrenador: 'entrenador@retuerto.local',
  fisio: 'fisio@retuerto.local', fisio2: 'fisio2@retuerto.local', loteria: 'loteria@retuerto.local', tienda: 'tienda@retuerto.local',
  familia: 'familia@retuerto.local', extrano: 'alguien@otro.local',
};

export type Perfil = keyof typeof U;
export type RolBd = 'anon' | 'authenticated' | 'service_role';

export interface TestDb {
  db: PGlite;
  one: <T>(sql: string, params?: unknown[]) => Promise<T>;
  all: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
  /** Ejecuta `fn` como ese perfil (rol authenticated con auth.uid/auth.jwt simulados). */
  como: <T>(perfil: Perfil | 'anon' | 'service_role', fn: () => Promise<T>) => Promise<T>;
  /** Llama a una RPC de public con argumentos con nombre, como PostgREST. */
  rpc: <T>(perfil: Perfil | 'anon' | 'service_role', fn: string, args?: Record<string, unknown>) => Promise<T>;
}

export async function crearBd({ demo = true } = {}): Promise<TestDb> {
  const db = new PGlite();
  await db.exec(read('tests/platform-stub.sql'));
  for (const file of MIGRACIONES) await db.exec(read(`migrations/${file}`));
  await db.exec(read('seed/retuerto_tenant.sql'));
  await db.exec(read('seed/retuerto_datos_iniciales.sql'));
  if (demo) await db.exec(read('seed/dev_local.sql'));

  async function all<T>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows;
  }
  async function one<T>(sql: string, params: unknown[] = []) {
    return (await all<T>(sql, params))[0]!;
  }
  async function como<T>(perfil: Perfil | 'anon' | 'service_role', fn: () => Promise<T>) {
    if (perfil === 'anon' || perfil === 'service_role') await db.exec(`set role ${perfil};`);
    else await db.exec(`set test.uid = '${U[perfil]}'; set test.email = '${EMAIL[perfil]}'; set role authenticated;`);
    try {
      return await fn();
    } finally {
      await db.exec('reset role; reset test.uid; reset test.email;');
    }
  }
  async function rpc<T>(perfil: Perfil | 'anon' | 'service_role', fn: string, args: Record<string, unknown> = {}) {
    const nombres = Object.keys(args);
    const valores = nombres.map(k => {
      const v = args[k];
      return v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v;
    });
    const lista = nombres.map((k, i) => `${k} => $${i + 1}`).join(', ');
    return como(perfil, async () => (await one<{ r: T }>(`select public.${fn}(${lista}) as r`, valores)).r);
  }
  return { db, one, all, como, rpc };
}
