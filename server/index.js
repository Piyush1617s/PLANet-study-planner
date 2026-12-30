import pg from 'pg';
import Redis from 'ioredis';
import { readFile } from 'node:fs/promises';
import { createApp } from './app.js';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL or launch with Docker Compose.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
pool.on('error', (error) => console.error('Idle database connection closed', error.code));
await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
const cache = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      commandTimeout: 350,
      retryStrategy: (n) => Math.min(n * 500, 30000),
    })
  : null;
cache?.on('error', (error) => console.warn('Redis unavailable', error.code));
const port = Number(process.env.PORT || 3000);
const server = createApp(pool, cache, process.env.COOKIE_SECURE === 'true').listen(port, () =>
  console.log('PLANet listening on port', port),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () =>
    server.close(async () => {
      cache?.disconnect();
      await pool.end();
    }),
  );
