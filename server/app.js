import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { installAuth } from './auth.js';
import { check, profile, settings, resources, snapshot, editItem } from './planner.js';

export function createApp(pool, cache, secure = false) {
  const app = express();
  const api = express.Router();
  app.use(
    helmet({
      strictTransportSecurity: secure ? undefined : false,
      contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': secure ? [] : null } },
    }),
  );
  app.use('/api', api);
  api.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      // A cross-origin form cannot set this header. The API does not enable CORS.
      if (!['GET', 'HEAD'].includes(req.method)) {
        check(
          req.get('X-Planet') === '1' && req.get('Sec-Fetch-Site') !== 'cross-site',
          403,
          'Use the PLANet app for this request.',
        );
      }
      next();
    },
    express.json({ limit: '256kb' }),
    cookieParser(),
  );
  api.get('/health', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ database: 'ready', cache: cache?.status === 'ready' ? 'ready' : 'bypassed' });
  });
  installAuth(api, pool, secure);

  async function read(req, res) {
    const { id, revision } = req.account;
    const key = 'planet:v1:' + id + ':' + revision;
    if (cache?.status === 'ready') {
      try {
        const data = await cache.get(key);
        if (data) {
          const state = JSON.parse(data);
          if (state.user.id === id && state.revision === revision) {
            res.set('X-Cache', 'HIT');
            return state;
          }
        }
      } catch {
        /* Fall through to PostgreSQL. */
      }
    }
    const state = await snapshot(pool, id);
    res.set('X-Cache', 'BYPASS');
    if (cache?.status === 'ready' && state.revision === revision) {
      try {
        await cache.set(key, JSON.stringify(state), 'EX', 120);
        res.set('X-Cache', 'MISS');
      } catch {
        /* Cache is optional. */
      }
    }
    return state;
  }
  api.get('/planner', async (req, res) => res.json(await read(req, res)));
  api.get('/:kind{/:id}', async (req, res) => {
    const { kind, id } = req.params;
    check(Object.hasOwn(resources, kind), 404, 'Unknown collection.');
    const list = (await read(req, res))[kind];
    const data = id ? list.find((item) => item.id === id) : list;
    check(data, 404, 'Item not found.');
    res.json(data);
  });

  // Lock one account per write. Versioned keys make old cache entries unreachable on commit.
  const write = (operation) => async (req, res) => {
    const owner = req.account.id;
    const db = await pool.connect();
    let state;
    try {
      await db.query('BEGIN');
      const result = await db.query(
        'UPDATE accounts SET revision=revision+1 WHERE id=$1 AND revision::text=$2',
        [owner, req.get('If-Match')],
      );
      check(result.rowCount, 409, 'Planner changed in another tab. Refresh and try again.');
      await operation(db, owner, req);
      state = await snapshot(db, owner);
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
    res.status(req.method === 'POST' ? 201 : 200).json(state);
  };
  api.patch(
    '/profile',
    write(async (db, owner, req) => {
      const { name, major } = profile.parse(req.body);
      await db.query('UPDATE accounts SET name=$2,major=$3 WHERE id=$1', [owner, name, major]);
    }),
  );
  api.patch(
    '/settings',
    write(async (db, owner, req) => {
      await db.query('UPDATE accounts SET settings=settings || $2::jsonb WHERE id=$1', [
        owner,
        settings.parse(req.body),
      ]);
    }),
  );
  api.put(
    '/notes/:month',
    write(async (db, owner, req) => {
      const month = z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .parse(req.params.month);
      const note = z
        .object({ text: z.string().max(10000) })
        .strict()
        .parse(req.body);
      await db.query(
        `INSERT INTO items(account_id,kind,id,data) VALUES($1,'notes',$2,$3)
    ON CONFLICT(account_id,kind,id) DO UPDATE SET data=excluded.data`,
        [owner, month, note],
      );
    }),
  );
  api.post('/:kind', write(editItem));
  api.patch('/:kind/:id', write(editItem));
  api.delete('/:kind/:id', write(editItem));
  api.use((req, res) => res.status(404).json({ error: 'Unknown API path.' }));
  app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
  app.use((error, req, res, next) => {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return res.status(422).json({ error: (issue.path.join('.') || 'Input') + ': ' + issue.message });
    }
    if (error.code === '23505')
      return res.status(409).json({ error: 'That email or category already exists.' });
    if (error.publicMessage) return res.status(error.status).json({ error: error.publicMessage });
    if (error.status === 413) return res.status(413).json({ error: 'Request too large.' });
    if (error.status === 400) return res.status(400).json({ error: 'Invalid request.' });
    console.error('Request failed', error.code ?? error.name);
    res.status(500).json({ error: 'Unable to complete the request. Please try again.' });
  });
  return app;
}
