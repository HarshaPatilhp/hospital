import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

async function main() {
  const dataDir = path.resolve(process.cwd(), '.local-pgdata');
  mkdirSync(dataDir, { recursive: true });
  const port = Number(process.env.PGPORT || 5432);
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1' });
  await server.start();
  console.log(`[backend:local-pg] PostgreSQL listening on 127.0.0.1:${port}`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[backend:local-pg] Fatal:', err);
  process.exit(1);
});
