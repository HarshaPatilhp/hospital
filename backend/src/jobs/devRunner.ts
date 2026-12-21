import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

async function main() {
  const dataDir = path.resolve(process.cwd(), '.local-pgdata');
  mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;

  const pgServer = new PGLiteSocketServer({
    db,
    port: Number(process.env.PGPORT || 5432),
    host: '127.0.0.1',
  });
  await pgServer.start();
  console.log('[backend] Local PostgreSQL listening on 127.0.0.1:5432');

  const apiProc = spawn('npm', ['run', 'dev'], {
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });

  const shutdown = async () => {
    apiProc.kill();
    await pgServer.stop();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[backend:devRunner] Fatal:', err);
  process.exit(1);
});
