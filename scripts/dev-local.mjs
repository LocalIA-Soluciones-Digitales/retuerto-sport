// Arranca la web con el backend LOCAL de la gestión del club (PGlite en memoria,
// datos ficticios, selector de perfil en /acceso). No toca Supabase.
// Uso: npm run dev:local [-- -p 4000]
import { spawn } from 'node:child_process';

const hijo = spawn('npx', ['next', 'dev', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, RETUERTO_PGLITE: '1' },
});
hijo.on('exit', code => process.exit(code ?? 0));
