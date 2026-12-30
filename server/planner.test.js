import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import Redis from 'ioredis';
import { createApp } from './app.js';

const schema = 'test_' + randomUUID().replaceAll('-', '');
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  options: '-c search_path=' + schema,
});
let server, cache, url;
before(async () => {
  assert.ok(process.env.DATABASE_URL, 'Set DATABASE_URL or run docker compose exec app npm test');
  await pool.query('CREATE SCHEMA ' + schema);
  await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  if (process.env.REDIS_URL) {
    cache = new Redis(process.env.REDIS_URL, { keyPrefix: schema + ':', maxRetriesPerRequest: 1 });
    await cache.ping();
  }
  server = createApp(pool, cache).listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api/';
});
after(async () => {
  server?.close();
  cache?.disconnect();
  if (process.env.DATABASE_URL) await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
  await pool.end();
});
function client() {
  let cookie = '',
    revision = '0';
  return async (path, method = 'GET', body, expected = 200, headers = {}) => {
    const response = await fetch(url + path, {
      method,
      headers: {
        cookie,
        'Content-Type': 'application/json',
        'X-Planet': '1',
        'If-Match': revision,
        ...headers,
      },
      body: JSON.stringify(body),
    });
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    const data = response.status === 204 ? {} : await response.json();
    assert.equal(response.status, expected, path + ' ' + JSON.stringify(data.error));
    if (data.revision) revision = data.revision;
    return { data, headers: response.headers };
  };
}
const account = () => ({
  name: 'Student',
  email: randomUUID() + '@example.org',
  password: randomUUID(),
});
async function register() {
  const call = client();
  await call('auth/register', 'POST', account(), 201);
  return call;
}
const task = {
  name: 'Review graphs',
  category: '',
  time: '11:30',
  dueDate: '2027-02-01',
  priority: 'high',
  urgency: 'low',
  completed: false,
};
test('session cookies, password hashing, login, logout and revocation', async () => {
  const call = client();
  const { name, ...login } = account();
  await call('planner', 'GET', undefined, 401);
  const result = await call('auth/register', 'POST', { name, ...login }, 201);
  assert.match(result.headers.get('set-cookie'), /HttpOnly/);
  const {
    rows: [user],
  } = await pool.query('SELECT password_hash FROM accounts WHERE email=$1', [login.email]);
  assert.ok(!user.password_hash.includes(login.password));
  const cookie = result.headers.get('set-cookie').split(';')[0];
  await call('auth/logout', 'POST', undefined, 204);
  await call('planner', 'GET', undefined, 401, { cookie });
  await call('auth/login', 'POST', { ...login, password: 'incorrect-password' }, 401);
  await call('auth/login', 'POST', login);
  assert.equal((await call('planner')).data.user.name, name);
});
test('untrusted writes, invalid dates and duplicate email are rejected', async () => {
  const call = client(),
    user = account();
  await call('auth/register', 'POST', user, 403, { 'X-Planet': '' });
  await call('auth/register', 'POST', user, 201);
  await call('auth/register', 'POST', { ...user, email: user.email.toUpperCase() }, 409);
  await call('tasks', 'POST', { ...task, dueDate: '2027-02-30' }, 422);
  await call('settings', 'PATCH', { defaultPomodoroDuration: 0 }, 422);
  assert.equal((await call('planner')).data.revision, '0');
});
test('users cannot read, modify or delete each other’s records', async () => {
  const a = await register(),
    b = await register();
  const { data } = await a('tasks', 'POST', task, 201);
  const path = 'tasks/' + data.tasks[0].id;
  await b(path, 'GET', undefined, 404);
  await b(path, 'PATCH', { completed: true }, 404);
  await b(path, 'DELETE', undefined, 404);
  await b('planner', 'GET', undefined, 401, { 'X-Account': data.user.id });
  assert.equal((await b('planner')).data.tasks.length, 0);
  assert.equal((await a(path)).data.completed, false);
});
test('cache hits, revision changes, stale writes and category cleanup', async () => {
  const call = await register();
  await call('planner');
  const read = await call('planner');
  assert.equal(read.headers.get('x-cache'), cache ? 'HIT' : 'BYPASS');
  const { data } = await call('categories', 'POST', { name: 'DSA' }, 201);
  const { data: created } = await call('tasks', 'POST', { ...task, category: 'DSA' }, 201);
  const path = 'tasks/' + created.tasks[0].id;
  await call(path, 'PATCH', { completed: true }, 409, { 'If-Match': '0' });
  await call(path, 'PATCH', { completed: true });
  await call('categories/' + data.categories[0].id, 'DELETE');
  const current = (await call('planner')).data.tasks[0];
  assert.equal(current.category, '');
  assert.equal(current.completed, true);
  await call(path, 'DELETE');
  assert.deepEqual((await call('tasks')).data, []);
});
test('profile, reminders, notes, events, sessions and calculated subject progress persist', async () => {
  const call = await register();
  await call('profile', 'PATCH', { name: 'Sam', major: 'AI' });
  await call('settings', 'PATCH', { reminderMinutes: 10 });
  await call('notes/2027-01', 'PUT', { text: 'Revise' });
  await call('events', 'POST', { name: 'Interview', date: '2027-01-20', time: '11:00' }, 201);
  await call('studySessions', 'POST', { subject: 'OS', date: '2027-01-10', duration: 25 }, 201);
  await call(
    'subjects',
    'POST',
    {
      name: 'OS',
      priority: 'high',
      tasks: [true, false].map((completed) => ({ id: randomUUID(), completed, name: 'Topic' })),
    },
    201,
  );
  const { data } = await call('planner');
  assert.equal(data.user.major, 'AI');
  assert.equal(data.settings.reminderMinutes, 10);
  assert.equal(data.notes['2027-01'], 'Revise');
  assert.equal(data.events[0].time, '11:00');
  assert.equal(data.studySessions[0].duration, 25);
  assert.equal(data.subjects[0].completion, 50);
});
