import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { check } from './planner.js';

const derive = promisify(scrypt);
const key = (password, salt) =>
  derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
const digest = (token) => createHash('sha256').update(token).digest('hex');
const credentials = z
  .object({
    email: z.string().trim().email().max(254).toLowerCase(),
    password: z.string().min(10).max(128),
  })
  .strict();
const registration = credentials.extend({ name: z.string().trim().min(1).max(100) });
const lifetime = 7 * 24 * 60 * 60 * 1000;

export function installAuth(api, pool, secure) {
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });
  api.post(['/auth/register', '/auth/login'], limit, async (req, res) => {
    const registering = req.path === '/auth/register';
    const { email, password, name } = (registering ? registration : credentials).parse(req.body);
    let id;
    if (registering) {
      const salt = randomBytes(16).toString('hex');
      const hash = salt + ':' + (await key(password, salt)).toString('hex');
      const result = await pool.query(
        'INSERT INTO accounts(email,password_hash,name) VALUES($1,$2,$3) RETURNING id',
        [email, hash, name],
      );
      id = result.rows[0].id;
    } else {
      const {
        rows: [account],
      } = await pool.query('SELECT id,password_hash FROM accounts WHERE email=$1', [email]);
      const [salt, hash] = account?.password_hash.split(':') ?? [randomBytes(16).toString('hex'), ''];
      const candidate = await key(password, salt);
      check(
        account && timingSafeEqual(candidate, Buffer.from(hash, 'hex')),
        401,
        'Incorrect email or password.',
      );
      id = account.id;
    }
    const token = randomBytes(32).toString('hex');
    await pool.query('DELETE FROM sessions WHERE expires_at<=now() OR digest=$1', [
      digest(req.cookies.planet || ''),
    ]);
    await pool.query(
      "INSERT INTO sessions(digest,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
      [digest(token), id],
    );
    res
      .cookie('planet', token, { ...cookie, maxAge: lifetime })
      .status(registering ? 201 : 200)
      .json({ id });
  });
  api.use(async (req, res, next) => {
    const token = req.cookies.planet;
    check(token, 401, 'Please sign in.');
    req.digest = digest(token);
    const {
      rows: [account],
    } = await pool.query(
      `SELECT a.id,a.revision FROM sessions s JOIN accounts a ON a.id=s.account_id
    WHERE s.digest=$1 AND s.expires_at>now()`,
      [req.digest],
    );
    check(account, 401, 'Please sign in again.');
    check(
      !req.get('X-Account') || account.id === req.get('X-Account'),
      401,
      'The signed-in account changed.',
    );
    req.account = account;
    next();
  });
  api.post('/auth/logout', async (req, res) => {
    await pool.query('DELETE FROM sessions WHERE digest=$1', [req.digest]);
    res.clearCookie('planet', cookie).sendStatus(204);
  });
}
