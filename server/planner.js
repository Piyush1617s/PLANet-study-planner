import { z } from 'zod';

export function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status, publicMessage: message });
}

const name = z.string().trim().min(1).max(160);
const date = z.string().date();
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .or(z.literal(''));
const priority = z.enum(['low', 'medium', 'high']);
const subtask = z.object({ id: z.string().uuid(), name, completed: z.boolean() }).strict();
export const resources = {
  tasks: z
    .object({
      name,
      completed: z.boolean(),
      dueDate: date.or(z.literal('')),
      time,
      category: z.string().trim().max(160),
      priority,
      urgency: priority,
    })
    .strict(),
  categories: z.object({ name }).strict(),
  events: z.object({ name, date, time }).strict(),
  subjects: z.object({ name, priority, tasks: z.array(subtask).max(500) }).strict(),
  studySessions: z.object({ subject: name, date, duration: z.number().int().min(1).max(1440) }).strict(),
};
export const profile = z.object({ name: name.max(100), major: z.string().trim().max(120) }).strict();
export const settings = z
  .object({
    defaultPomodoroDuration: z.number().int().min(1).max(60),
    firstDayOfWeek: z.enum([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]),
    weeklyHours: z.number().int().min(1).max(168),
    completionTarget: z.number().int().min(0).max(100),
    reminderMinutes: z.union([0, 10, 30, 60, 1440].map((n) => z.literal(n))),
  })
  .partial()
  .strict();

export async function snapshot(db, id) {
  const {
    rows: [account],
  } = await db.query(
    `
 SELECT a.id,a.email,a.name,a.major,a.joined_at AS "joinedDate",a.settings,a.revision,
 (SELECT json_agg(json_build_object('kind',kind,'id',id,'data',data) ORDER BY created_at,id)
 FROM items WHERE account_id=a.id) AS items FROM accounts a WHERE a.id=$1`,
    [id],
  );
  const { items, settings, revision, ...user } = account;
  const state = {
    user,
    settings,
    revision,
    tasks: [],
    events: [],
    subjects: [],
    categories: [],
    studySessions: [],
    notes: {},
  };
  for (const { kind, id, data } of items ?? []) {
    if (kind === 'notes') {
      state.notes[id] = data.text;
      continue;
    }
    if (kind === 'subjects') {
      const done = data.tasks.filter((t) => t.completed).length;
      data.completion = data.tasks.length ? Math.round((100 * done) / data.tasks.length) : 0;
    }
    state[kind].push({ ...data, id });
  }
  return state;
}

export async function editItem(db, owner, { params, method, body }) {
  const { kind, id } = params;
  check(Object.hasOwn(resources, kind), 404, 'Unknown collection.');
  const keys = [owner, kind, id];
  let previous;
  if (id) {
    const { rows } = await db.query(
      'SELECT data FROM items WHERE account_id=$1 AND kind=$2 AND id=$3',
      keys,
    );
    check(rows.length, 404, 'Item no longer exists.');
    previous = rows[0].data;
  }
  let value;
  if (method === 'DELETE') {
    await db.query('DELETE FROM items WHERE account_id=$1 AND kind=$2 AND id=$3', keys);
  } else {
    const input = resources[kind].partial().parse(body);
    value = resources[kind].parse({ ...previous, ...input });
    if (kind === 'tasks' && value.category) {
      const category = await db.query(
        "SELECT 1 FROM items WHERE account_id=$1 AND kind='categories' AND data->>'name'=$2",
        [owner, value.category],
      );
      check(category.rowCount, 422, 'Choose an existing category.');
    }
    if (kind === 'subjects') {
      check(
        new Set(value.tasks.map((t) => t.id)).size === value.tasks.length,
        422,
        'Duplicate checklist entry.',
      );
    }
    if (id)
      await db.query('UPDATE items SET data=$4 WHERE account_id=$1 AND kind=$2 AND id=$3', [
        ...keys,
        value,
      ]);
    else
      await db.query('INSERT INTO items(account_id,kind,data) VALUES($1,$2,$3)', [owner, kind, value]);
  }
  if (kind === 'categories' && previous) {
    await db.query(
      `UPDATE items SET data=jsonb_set(data,'{category}',to_jsonb($3::text))
   WHERE account_id=$1 AND kind='tasks' AND data->>'category'=$2`,
      [owner, previous.name, value?.name ?? ''],
    );
  }
}
