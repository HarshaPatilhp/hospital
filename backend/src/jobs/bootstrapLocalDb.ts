import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

function runAsync(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: true });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
    });
    child.on('error', reject);
  });
}

async function main() {
  const dataDir = path.resolve(process.cwd(), '.local-pgdata');
  mkdirSync(dataDir, { recursive: true });

  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({ db, port: 5432, host: '127.0.0.1' });
  await server.start();
  console.log('[backend:bootstrap] Local PostgreSQL listening on 127.0.0.1:5432');

  try {
    await runAsync('npx', ['prisma', 'migrate', 'deploy']);
    await runAsync('npx', ['tsx', 'prisma/seed.ts']);
    console.log('[backend:bootstrap] Migrations & seed completed.');
  } finally {
    await server.stop();
    await db.close();
  }
}

main().catch((err) => {
  console.error('[backend:bootstrap] Failed:', err);
  process.exit(1);
});
