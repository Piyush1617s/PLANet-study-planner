# PLANet study planner

A student can schedule tasks, break subjects into checklists, keep monthly notes and track focus sessions against weekly goals. Each account has its own planner.

![PLANet dashboard showing example subjects, deadlines and study sessions](docs/dashboard.png)

The screenshot uses example data. A new account starts empty.

## Run locally

Install Docker Desktop with Compose, start Docker and run this from the folder containing `compose.yaml`.

```sh
docker compose up --build -d --wait
```

Open [PLANet](http://localhost:3000) and choose **Create Account**. Use a password of 10–128 characters. The [health endpoint](http://localhost:3000/api/health) reports database and cache availability.

```sh
docker compose exec app npm test
docker compose logs app
docker compose down
```

PostgreSQL keeps the planner in a named volume between runs. Compose binds the web port to localhost. For a different port, copy `.env.example` to `.env` and set `PLANET_PORT`. If you set a database password, choose a random URL-safe value before creating the volume.

**Upgrading from the browser-only version** — Register a new account. The older version kept credentials and planner entries in browser storage, and the entries were shared between accounts. This version leaves that data untouched. Copy the entries you want to keep from the old version before clearing its site data. There are no built-in accounts.

## Demo walkthrough

1. In **Tasks**, create a DSA category and add “Review graphs” with a deadline ten minutes from now. The reminder appears above the dashboard. Mark the task complete to clear it.
2. In **Subjects**, create Operating Systems and add two checklist items. Complete one and show the 50% progress bar.
3. In **Settings**, set a one-minute focus duration. Start the Pomodoro timer and open the calendar. When the work interval finishes, open **Profile** to see recorded study time. Breaks are excluded.
4. Open the app in a private window with another account. Its planner starts empty. Sign back into the first account to see the original records.

Reminders run while the app is open. Choose 10, 30, 60 or 1,440 minutes, or turn reminders off. The browser interprets dates in its local time zone. Untimed events use 9 AM and untimed tasks use 11:59 PM. Unfinished tasks stay in the reminder list for a day after the deadline. Closing or reloading the page resets a running timer. There is no email or background push service.

## How it works

- **React, TypeScript and Vite** render the original PLANet interface. The React context reads the signed-in planner on load, on window focus and every 45 seconds. Writes use the server response to refresh the UI.
- **Express and Zod** validate requests. Login uses salted scrypt password hashes. A random session token is held in a seven-day HttpOnly SameSite cookie. PostgreSQL stores its SHA-256 digest. Logout revokes the session. Login and registration share an IP rate limit.
- **PostgreSQL** has accounts, sessions and planner items. Each item has an owner, a collection, an ID and a validated JSONB payload. The composite key scopes lookups to the account. A write increments the account revision and changes the item in one transaction. A stale revision returns HTTP 409 instead of overwriting a newer change.
- **Redis** holds planner snapshots for 120 seconds. Keys include the account ID and revision. After a commit, subsequent reads use a different key. Authentication always checks PostgreSQL. A cache outage falls back to PostgreSQL. Inspect the `X-Cache` response header for `HIT`, `MISS` or `BYPASS`.

A whole-planner snapshot keeps a personal dashboard simple. For larger histories, paginate sessions and move summaries into SQL. Account-level revisions can also reject unrelated simultaneous edits. Per-item versions would reduce those conflicts.

## REST reference

Use the same origin and send JSON with `X-Planet: 1` on writes. Keep the session cookie. For planner mutations send the current `revision` from `GET /api/planner` as the raw `If-Match` value. The UI also sends the account ID as `X-Account` to catch account changes in another tab. The authenticated session determines ownership.

| Method | URL | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account with name, email and password |
| POST | `/api/auth/login`, `/api/auth/logout` | Start or revoke a session |
| GET | `/api/planner` | Get user, revision, settings, all items and notes |
| GET, POST | `/api/{collection}` | List or create items |
| GET, PATCH, DELETE | `/api/{collection}/{id}` | Read, update or delete an item |
| PATCH | `/api/profile`, `/api/settings` | Edit display name and major, or update preferences |
| PUT | `/api/notes/YYYY-MM` | Save a monthly note with a text field |

Collections are `tasks`, `categories`, `subjects`, `events` and `studySessions`. See [validation rules](server/planner.js) and [request examples](server/planner.test.js). Successful planner writes return the updated planner. Validation errors return 422, expired sessions return 401 and unknown or unowned items return 404.

## Development and deployment

For local development without Docker, use Node.js 24 and a PostgreSQL database. Set `DATABASE_URL` in the shell, optionally set `REDIS_URL`, run `npm ci` and then `npm start`. Run `npm run dev` in another terminal and open [the development UI](http://localhost:8080). Vite forwards API calls to port 3000. For a single production process run `npm run build` before `npm start`.

The API initializes its schema on startup. The integration suite uses its own temporary schema and requires permission to create it. Run `npm run typecheck`, `npm run build` and `npm test` with the database configured. GitHub Actions builds the Docker image, waits for service readiness and runs the suite on pushes and pull requests.

For a hosted deployment, serve the built frontend and API together through HTTPS. Set `COOKIE_SECURE=true`, provision private database and cache endpoints, configure proxy rate limiting and keep credentials outside Git. The original static frontend deployment needs the API and database before it can run this version.

## Project history

This upgrade builds on [MitulRastogi908/PLANet-study-planner](https://github.com/MitulRastogi908/PLANet-study-planner), forked from [Piyush1617s/PLANet-study-planner](https://github.com/Piyush1617s/PLANet-study-planner). The original project supplied the space-themed interface and planner workflows.
