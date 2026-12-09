# Vachanamrut Pool App: 50-Step Agent Build Instructions

Execute the steps strictly in order. Do not skip ahead. After each step, run its **Verify** check before moving on. The app is finished when Step 50 passes.

## Product summary (read first)

- **Stack:** Cloudflare Workers (backend + static asset serving), vanilla JS/HTML/CSS frontend, PostgreSQL.
- **Repo root contains:** `list.json` (array of exactly 262 Vachanamrut titles in Gujarati), `frontend/`, `backend/`.
- **Pages:** (1) public User page at a unique per-pool URL, Gujarati UI. (2) Admin page at a secret, hard-to-guess URL, English UI.
- **User flow:** open pool URL, press one button, see a random Vachanamrut **number** (not text), enter a 6-character SMK-ID (letters and/or digits), confirm. The DB records which number was assigned to which SMK-ID.
- **Pool logic:** numbers 1-262 are drawn without repetition inside a cycle. When all 262 are used, a new cycle starts and all 262 become available again. Cycles are counted.
- **Admin:** creates pools (name, start date/time, end date/time, timezone), gets a unique public URL per pool, can edit dates later, sees analytics per pool (picked, remaining, % complete, completed cycles).
- **Rules:** user side Gujarati, admin side English, light theme only, Hindu spiritual look, home page `/` returns 404, admin URL is secret, no login. Concurrency-safe picking.

### Global conventions for the agent

- Language: JavaScript (ES modules). No TypeScript, no frontend frameworks, no build step for the frontend.
- Placeholder `<app-name>` is used for the database user, database name and schema name. Use the real value from `DATABASE_URL` once provided.
- Never hardcode secrets. Use environment variables and Wrangler secrets.
- Commit after every phase with a clear message.

---

## Phase 1: Project foundation (Steps 1-6)

**1. Inspect the repository.** List the repo root. Confirm `list.json`, `frontend/` and `backend/` exist. Open `list.json`, parse it with Node, and print its length. *Verify:* length is exactly 262 and every item is a non-empty string. If not, stop and report the discrepancy.

**2. Check the toolchain.** Run `node -v` (need 20 or newer), `npm -v`, and `npx wrangler --version`. Install Node 20+ or Wrangler 3+ if missing. *Verify:* all three commands print versions.

**3. Initialise the backend package.** In `backend/`, run `npm init -y`, set `"type": "module"`, and add scripts: `dev` (`wrangler dev`), `deploy` (`wrangler deploy`), `migrate` (`node scripts/migrate.mjs`), `test:concurrency` (`node scripts/concurrency-test.mjs`). *Verify:* `package.json` is valid JSON with those scripts.

**4. Install backend dependencies.** Run `npm i pg luxon nanoid` and `npm i -D wrangler dotenv`. `pg` is the Postgres driver (needs the `nodejs_compat` flag), `luxon` handles timezone conversion, `nanoid` generates public slugs. *Verify:* all appear in `package.json`.

**5. Create the folder structure.**

```
backend/
  src/
    index.js          (entry, router)
    db.js             (connection helper)
    routes/
      public.js
      admin.js
    lib/
      time.js         (timezone helpers)
      validate.js
      http.js         (json/error helpers)
    data.js           (loads list.json)
  migrations/
    001_init.sql
  scripts/
    migrate.mjs
    concurrency-test.mjs
  wrangler.toml
  .dev.vars
frontend/
  user/   (index.html, app.js, styles.css)
  admin/  (index.html, app.js, styles.css)
  shared/ (theme.css)
  404.html
```

Create all empty files and folders. *Verify:* `tree` or `ls -R` matches.

**6. Add `.gitignore` and env templates.** Ignore `node_modules`, `.dev.vars`, `.env`, `.wrangler`. Create `backend/.env.example` and `backend/.dev.vars.example` with the keys `DATABASE_URL`, `DB_SCHEMA`, `ADMIN_SECRET`. *Verify:* real secret files are git-ignored; example files are not.

---

## Phase 2: Database design and migrations (Steps 7-13)

**7. Decide the schema.** Use one dedicated schema named from the `DB_SCHEMA` env var (default `<app-name>`). Never create tables in `public`. All SQL must reference tables with the schema prefix, or run `SET search_path` at connection time.

**8. Write `001_init.sql`: schema and pools table.**

```sql
CREATE SCHEMA IF NOT EXISTS <schema>;
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- only if permitted; otherwise use gen_random_uuid() built into PG13+

CREATE TABLE IF NOT EXISTS <schema>.pools (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  timezone    text NOT NULL,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pools_time_order CHECK (ends_at > starts_at)
);
```

Store instants as UTC `timestamptz`; the `timezone` column stores the IANA name the admin chose (for display and editing). *Verify:* SQL is syntactically valid.

**9. Add the assignments table to the same file.**

```sql
CREATE TABLE IF NOT EXISTS <schema>.assignments (
  id          bigserial PRIMARY KEY,
  pool_id     uuid NOT NULL REFERENCES <schema>.pools(id) ON DELETE CASCADE,
  cycle       integer NOT NULL CHECK (cycle >= 1),
  number      integer NOT NULL CHECK (number BETWEEN 1 AND 262),
  status      text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','confirmed')),
  smk_id      char(6),
  reservation_token text NOT NULL UNIQUE,
  reserved_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CONSTRAINT assignments_unique_pick UNIQUE (pool_id, cycle, number),
  CONSTRAINT assignments_smk_format CHECK (smk_id IS NULL OR smk_id ~ '^[A-Z0-9]{6}$'),
  CONSTRAINT assignments_confirmed_has_smk CHECK (status <> 'confirmed' OR smk_id IS NOT NULL)
);
```

The `UNIQUE (pool_id, cycle, number)` constraint is the final safety net against collisions even if application logic fails.

**10. Add indexes.** `CREATE INDEX ON <schema>.assignments (pool_id, cycle)`, `CREATE INDEX ON <schema>.assignments (pool_id, smk_id)`, and an index on `pools(starts_at, ends_at)`.

**11. Add a migrations tracking table.** `CREATE TABLE IF NOT EXISTS <schema>.schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now());`. Because the schema itself may not exist yet, the migrate script (next step) must create the schema first, then this table.

**12. Write `scripts/migrate.mjs`.** Load `DATABASE_URL` and `DB_SCHEMA` via `dotenv`. Connect with `pg.Client`. Run `CREATE SCHEMA IF NOT EXISTS`, create `schema_migrations`, read every `.sql` file in `migrations/` in alphabetical order, replace the literal token `<schema>` with the validated schema name (allow only `/^[a-z_][a-z0-9_]*$/`), skip files already recorded, run each inside a transaction, and record it. Log what ran.

**13. Run the migration.** Copy the real `DATABASE_URL` into `backend/.env`, set `DB_SCHEMA`, run `npm run migrate`. *Verify:* using `psql`, run `\dt <schema>.*` and confirm `pools`, `assignments`, `schema_migrations` exist. Run the migration a second time and confirm it is a no-op (idempotent).

---

## Phase 3: Worker configuration and shared helpers (Steps 14-20)

**14. Write `wrangler.toml`.**

```toml
name = "vachanamrut-pool"
main = "src/index.js"
compatibility_date = "2025-01-01"
compatibility_flags = ["nodejs_compat"]

[assets]
directory = "../frontend"
binding = "ASSETS"
run_worker_first = true

[vars]
DB_SCHEMA = "<app-name>"
```

`run_worker_first = true` is essential: the Worker decides every route (so `/` can return 404) and then fetches files from `env.ASSETS` explicitly. *Verify:* `npx wrangler deploy --dry-run` passes config validation.

**15. Configure local secrets.** In `backend/.dev.vars` set `DATABASE_URL`, `DB_SCHEMA`, and `ADMIN_SECRET` (generate with `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`, 48 hex chars). Document that in production `ADMIN_SECRET` and `DATABASE_URL` are set via `wrangler secret put`.

**16. Write `db.js`.** Export `withClient(env, fn)`: create a `pg.Client` with `connectionString: env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL`, connect, run `SET search_path TO <schema>, public` (schema validated by regex), execute `fn(client)`, and always `client.end()` in `finally`. Export `withTransaction(env, fn)` which wraps `BEGIN`/`COMMIT`/`ROLLBACK`. Do not keep global connections across requests (Workers are stateless per request).

**17. Write `http.js` helpers.** `json(data, status=200)` returns a `Response` with `content-type: application/json; charset=utf-8` and `cache-control: no-store`. `notFound()` returns a plain 404 Response. `badRequest(message)`, `conflict(message, code)`, and `serverError()` return JSON errors with a stable `code` field (for example `POOL_NOT_STARTED`, `POOL_ENDED`, `INVALID_SMK`, `RESERVATION_EXPIRED`). Add `securityHeaders(response)` that adds `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`, and a CSP that allows `self`, Google Fonts, and inline styles only if unavoidable.

**18. Write `data.js`.** `import list from '../../list.json' with { type: 'json' };` (or the repo-relative path that resolves). Export `TOTAL = list.length`, `getTitle(n)` (1-based). Throw at module load if `TOTAL !== 262`. *Verify:* `wrangler dev` boots without error.

**19. Write `time.js` using Luxon.** Export `zonedToUtcISO(localDateTimeString, zone)`: parse `YYYY-MM-DDTHH:mm` with `DateTime.fromISO(str, { zone })`, reject if `!dt.isValid`, return `dt.toUTC().toISO()`. Export `isValidZone(zone)` via `DateTime.local().setZone(zone).isValid`. Export `utcToZonedLocal(isoUtc, zone)` returning `YYYY-MM-DDTHH:mm` for pre-filling edit forms. Handle DST-gap edge cases by rejecting invalid local times with a clear message.

**20. Write `validate.js`.** `normalizeSmk(input)`: trim, uppercase, must match `/^[A-Z0-9]{6}$/` else return null. `validatePoolInput(body)`: requires `name` (1-100 chars), `timezone` (valid IANA), `startLocal`, `endLocal`; converts both to UTC and requires end strictly after start. Return `{ ok, errors, value }`.

---

## Phase 4: Core picking logic (Steps 21-26)

**21. Understand the concurrency requirement.** Many users press the button at the same instant for the same pool. The pick must run in one transaction guarded by a per-pool lock so two requests can never read the same free set. Use `pg_advisory_xact_lock(hashtextextended(pool_id::text, 0))`, which serialises picks per pool only and releases automatically at commit or rollback.

**22. Write `pickNumber(client, pool)` algorithm.** Inside a transaction:

1. Acquire the advisory lock for the pool.
2. Delete stale reservations: `DELETE FROM assignments WHERE pool_id=$1 AND status='reserved' AND reserved_at < now() - interval '10 minutes'`.
3. Find `maxCycle = COALESCE(MAX(cycle),1)` for the pool.
4. Count used numbers in `maxCycle` (reserved plus confirmed). If the count equals 262, set `cycle = maxCycle + 1` and the used set is empty.
5. Pick a random free number in a single query: `SELECT n FROM generate_series(1,262) n WHERE n NOT IN (SELECT number FROM assignments WHERE pool_id=$1 AND cycle=$2) ORDER BY random() LIMIT 1`.
6. Insert the row with `status='reserved'`, a fresh `reservation_token` (`crypto.randomUUID()`), and return `{ number, cycle, token }`.

This is fast (262 rows maximum), always uses the latest DB state, and the unique constraint backs it up.

**23. Write `confirmAssignment(client, poolId, token, smk)`.** In a transaction: `UPDATE assignments SET status='confirmed', smk_id=$3, confirmed_at=now() WHERE pool_id=$1 AND reservation_token=$2 AND status='reserved' RETURNING number, cycle`. If zero rows, check whether it was already confirmed (return the same number, idempotent) or expired (return `RESERVATION_EXPIRED`). Re-check that the pool is still within its time window at confirmation time as well.

**24. Write `getPoolWindowStatus(pool, now)`.** Returns `upcoming`, `active`, or `ended` by comparing `now` with `starts_at` and `ends_at`. Use the database clock (`SELECT now()`) rather than the Worker clock to avoid skew. The start is inclusive, the end exclusive.

**25. Decide the SMK-ID repeat policy and encode it.** Default: the same SMK-ID **may** receive multiple numbers (the requirement only says the DB must record who got what). Implement it as a single constant `ALLOW_MULTIPLE_PER_SMK = true` in `validate.js` so it can be flipped to a one-per-pool rule later with a unique index on `(pool_id, smk_id)`.

**26. Unit-check the logic with a script.** Create a temporary pool through SQL, call `pickNumber` 262 times sequentially and confirm 262 unique numbers in cycle 1, then call once more and confirm cycle 2. Delete the test pool afterwards. *Verify:* output prints success.

---

## Phase 5: API routes (Steps 27-34)

**27. Build the router in `index.js`.** Parse `new URL(request.url)`. Routing table:

| Path | Behaviour |
| --- | --- |
| `/` and any unknown path | 404 |
| `/p/:slug` | serve `/user/index.html` from `env.ASSETS` |
| `/api/p/:slug` (GET) | public pool info and window status |
| `/api/p/:slug/pick` (POST) | reserve a number |
| `/api/p/:slug/confirm` (POST) | confirm with SMK-ID |
| `/<ADMIN_SECRET>/` | serve `/admin/index.html` |
| `/api/<ADMIN_SECRET>/pools` (GET, POST) | list and create pools |
| `/api/<ADMIN_SECRET>/pools/:id` (PUT) | update pool |
| `/api/<ADMIN_SECRET>/pools/:id/analytics` (GET) | analytics |
| `/assets/*` | static CSS, JS, fonts from `env.ASSETS` (only allow `/user/`, `/admin/`, `/shared/` prefixes) |

The admin secret path segment is compared using a constant-time comparison. Any mismatch returns the generic 404 (never 401 or 403, so the existence of admin is not revealed). Wrap every handler in try/catch returning `serverError()` and log the error.

**28. Implement `GET /api/p/:slug`.** Look up the pool by slug. Return `{ name, status, startsAt, endsAt, timezone }` with the status computed from DB time. Unknown slug returns 404. Never expose the internal pool `id` publicly.

**29. Implement `POST /api/p/:slug/pick`.** Check the window status: `upcoming` returns 409 `POOL_NOT_STARTED` with `startsAt`; `ended` returns 409 `POOL_ENDED`; `active` runs `pickNumber` and returns `{ number, token, cycle }`. Do **not** return the title text. Add `Cache-Control: no-store`.

**30. Implement `POST /api/p/:slug/confirm`.** Body `{ token, smk }`. Validate the token format (UUID) and the SMK via `normalizeSmk`. Call `confirmAssignment`. Return `{ number, smk }` on success, or a coded error otherwise.

**31. Implement `POST /api/<secret>/pools`.** Validate with `validatePoolInput`. Generate `slug = nanoid(12)` using the alphabet `0123456789abcdefghijklmnopqrstuvwxyz` (retry on unique violation, up to 5 times). Insert and return the pool plus `publicUrl = ${origin}/p/${slug}`.

**32. Implement `GET /api/<secret>/pools` and `PUT /api/<secret>/pools/:id`.** The list returns all pools newest first with counts: `totalPicked`, `currentCycle`, `completedCycles`, `status`, `publicUrl`, plus `startLocal` and `endLocal` computed through `utcToZonedLocal`. The update accepts the same payload as create, re-validates, and sets `updated_at`. The slug never changes on update (so shared URLs keep working); extending the dates re-opens an old pool, which satisfies the "unless admin updates date/time" rule.

**33. Implement `GET /api/<secret>/pools/:id/analytics`.** Run these queries for the pool and return a single JSON object:

- `totalPicked` (confirmed count) and `reservedPending`.
- `currentCycle` and `completedCycles` (cycles where confirmed+reserved count reached 262).
- `currentCycleCount` and `percentComplete = round(currentCycleCount / 262 * 100, 1)`.
- `pickedNumbers`: sorted numbers in the current cycle, each with its Gujarati title from `getTitle`.
- `remainingNumbers`: the complement of that set with titles.
- `recent`: the last 20 confirmed assignments with `smk`, `number`, `cycle`, `confirmedAt`. Admin responses are in English field names; titles remain Gujarati text from the list.

**34. Add basic abuse protection.** Add a small in-memory per-IP limiter (for example 30 pick requests per minute using `CF-Connecting-IP`) or use Cloudflare's rate limiting binding if available. Return 429 on breach. Also cap request body size at 2 KB for POST routes. *Verify (Steps 27-34):* start `wrangler dev` and use `curl` to hit each endpoint: wrong admin secret gives 404, `/` gives 404, create pool works, public GET works.

---

## Phase 6: Shared theme and the User page (Steps 35-41)

**35. Create the spiritual light theme in `frontend/shared/theme.css`.** CSS variables: `--saffron: #E8731A`, `--kesari-deep: #C2410C`, `--maroon: #7A1F1F`, `--gold: #C9962B`, `--cream: #FFF8EC`, `--sandal: #F6E7C8`, `--ink: #3B2417`. Set `color-scheme: light` and force a light background even if the OS prefers dark (do not add any `prefers-color-scheme: dark` rules). Body background is cream with a subtle CSS radial-gradient mandala or lotus pattern (pure CSS or an inline SVG data URI, no remote images). Add a decorative border with gold lines, rounded cards with soft sandal shadows, and an "ૐ" glyph used as a header ornament. Load Google Fonts: `Noto Sans Gujarati` (body) and `Noto Serif Gujarati` (headings), with system fallbacks, and `Inter` for the admin.

**36. Build the user page HTML (`frontend/user/index.html`).** Set `<html lang="gu">`, the viewport meta, and `noindex`. Layout, top to bottom: header with ૐ ornament and the title "શ્રી વચનામૃત" plus the pool name (filled in by JS); a status banner area; one large primary button (saffron gradient, gold border, min height 64 px) labelled `વચનામૃત નંબર મેળવો`; a hidden result card; a hidden SMK form; a hidden success card. Exactly one button is visible on initial load.

**37. Write all Gujarati strings in one `STRINGS` object in `user/app.js`.** Required strings:

- Button: `વચનામૃત નંબર મેળવો`.
- Result lead: `આપનો વચનામૃત નંબર` plus the big number.
- Acknowledge text: `કૃપા કરીને આ વચનામૃત વાંચવા માટે સ્વીકારો.`
- SMK label: `આપનો SMK-ID દાખલ કરો` with hint `૬ અક્ષર (અંગ્રેજી અક્ષર અથવા અંક)`.
- Accept button: `સ્વીકારો`.
- Success: `જય સ્વામિનારાયણ! આપનું વચનામૃત નંબર X નોંધાઈ ગયું છે. કૃપા કરીને વાંચો.`
- Errors: not started (`આ સમૂહ હજી શરૂ થયો નથી. શરૂઆત: …`), ended (`આ સમૂહ પૂર્ણ થયો છે.`), invalid SMK (`કૃપા કરીને ૬ અક્ષરનો સાચો SMK-ID દાખલ કરો.`), expired (`સમય પૂર્ણ થયો, ફરી પ્રયત્ન કરો.`), generic (`કંઈક ભૂલ થઈ. ફરી પ્રયત્ન કરો.`), network. Show the number using Gujarati digits via `n.toLocaleString('gu-IN-u-nu-gujr')` (fall back to a manual digit map `૦૧૨૩૪૫૬૭૮૯`). Show dates in the pool's timezone using `Intl.DateTimeFormat('gu-IN', { timeZone, dateStyle:'medium', timeStyle:'short' })`.

**38. Write the page load logic.** Read the slug from `location.pathname.split('/')[2]`. `fetch('/api/p/' + slug)`. If 404, render a Gujarati "invalid link" message and hide the button. If `upcoming`, show the start time and disable the button. If `ended`, show the ended message and disable the button. If `active`, enable the button.

**39. Write the button click logic.** On click: disable the button and show a spinner, `POST /api/p/:slug/pick`, on success hide the button, show the big number in a decorative frame (gold ring, ૐ), store the token in a JS variable (and `sessionStorage` so a refresh in the same tab does not lose it), and reveal the SMK form. Map error codes to Gujarati messages and re-enable the button on retryable errors. Each click always asks the server (no client-side caching of numbers).

**40. Write the SMK form logic.** Input `maxlength=6`, `autocapitalize=characters`, `inputmode=text`, `pattern=[A-Za-z0-9]{6}`. Uppercase on input and strip non-alphanumerics. Disable `સ્વીકારો` until 6 valid characters. On submit `POST /api/p/:slug/confirm`, then show the success card with the number. After success, clear the token from `sessionStorage` and offer no second button on the same screen unless the pool policy allows another pick (keep the single-button principle: after success show only the success message, and a page reload returns to the initial state).

**41. Make the user page responsive and accessible.** Mobile first, max-width 480 px centred card, font sizes at least 18 px, buttons at least 48 px tall, ARIA live region for status messages, visible focus rings, sufficient contrast (maroon text on cream). Test at 360 px and at desktop width. *Verify:* open `/p/<slug>` from a test pool: states for upcoming, active, ended, invalid slug, and the full pick-confirm flow all work.

---

## Phase 7: Admin page (Steps 42-46)

**42. Build the admin HTML (`frontend/admin/index.html`).** English UI, `lang="en"`, `noindex`, same light spiritual theme. Sections: header ("Vachanamrut Pool Admin"), a "Create pool" card, a "Pools" list, and an analytics drawer/modal. The Create form fields: Pool name; Start date and time (`datetime-local`); End date and time (`datetime-local`); Timezone (a `<select>` populated from `Intl.supportedValuesOf('timeZone')`, defaulting to `Intl.DateTimeFormat().resolvedOptions().timeZone`, with `America/Toronto` and `Asia/Kolkata` pinned on top); Submit.

**43. Write the admin API client in `admin/app.js`.** The admin secret is the first path segment of the current URL, so derive `const base = '/api/' + location.pathname.split('/')[1]`. Implement `api.listPools`, `createPool`, `updatePool`, `analytics`. Show toast messages for success and errors. Never write the secret to `localStorage` or log it.

**44. Implement pool creation and the share URL.** On a successful create show a highlighted box with the full public URL (`publicUrl`), a **Copy link** button (`navigator.clipboard`, with a fallback to select-and-copy), and an **Open** link. Refresh the pools list afterwards. Client-side validation: all fields required, end after start. Display server validation errors under the form.

**45. Implement the pools table and mobile cards.** Desktop (min-width 768 px): a `<table>` with columns Name, Status (badge: Upcoming, Active, Ended), Starts (in pool timezone), Ends, Timezone, Picks, Cycles, and Actions (View analytics, Edit, Copy link). Mobile: hide the table and render each pool as a card with the same data stacked and full-width action buttons. Implement this with a single data render function that outputs both structures and CSS media queries that toggle them. The Edit action opens the create form pre-filled in edit mode (using `startLocal`, `endLocal`, `timezone`) and submits through `PUT`; show a note that changing dates re-opens or closes the pool, and that the URL stays the same.

**46. Implement the analytics view.** Clicking **View analytics** opens a modal (full-screen on mobile) that calls the analytics endpoint and shows: stat tiles (Total picks, Current cycle, Completed full cycles, Percent complete of current cycle with a progress bar, Pending reservations); a **Picked** grid and a **Remaining** grid, each a wrap of number chips (1-262; picked chips filled saffron, remaining chips outlined) with the Gujarati title in a tooltip or an expandable list; a recent assignments table (SMK-ID, number, cycle, time). Add a Refresh button. The modal closes with Esc or a close button.

---

## Phase 8: Hardening, testing, deployment (Steps 47-50)

**47. Wire static serving and 404 behaviour fully.** In `index.js`, for `/p/:slug` fetch `/user/index.html` from `env.ASSETS`; for the admin path fetch `/admin/index.html`; for `/assets/user/*`, `/assets/admin/*`, `/assets/shared/*` rewrite to the matching file. Reference these paths in the HTML (`/assets/shared/theme.css`, etc.). Everything else, including `/`, `/admin`, `/index.html`, `/api` and `/robots.txt` variants, returns the `frontend/404.html` page with status 404 (a simple, themed, neutral page). Add `/robots.txt` returning `Disallow: /`. Apply `securityHeaders` to every response. *Verify:* `curl -i /` gives 404; `curl -i /admin` gives 404; the admin secret URL loads; wrong secret gives 404; `/p/<slug>` loads.

**48. Run the concurrency test.** Write `scripts/concurrency-test.mjs`: create a pool through the admin API with an active window, fire 262 parallel `POST /pick` requests, then confirm each with a unique generated SMK-ID (for example `T00001`...). Assert that all 262 numbers are unique, all in cycle 1; fire 10 more and assert they land in cycle 2; compare against the analytics endpoint (completed cycles = 1, current cycle count = 10). Also test: pick before start gives `POOL_NOT_STARTED`; pick after end gives `POOL_ENDED`; edit dates to extend the end and confirm picking works again; bad SMK-IDs are rejected; an expired reservation (set `reserved_at` back 11 minutes via SQL) cannot be confirmed. *Verify:* the script prints PASS for every assertion.

**49. Prepare production deployment.** Create a Hyperdrive config (or a reachable Postgres endpoint; note that `127.0.0.1` only works for local dev, so production needs a publicly reachable or tunnelled database) and add the binding `[[hyperdrive]] binding = "HYPERDRIVE"` with `localConnectionString` for dev. Set secrets: `wrangler secret put ADMIN_SECRET` and `wrangler secret put DATABASE_URL`. Run `npm run migrate` against the production database. Run `npm run deploy`. Confirm that the deployed `/` returns 404, the secret admin URL works over HTTPS, and a pool created in production produces a working public link.

**50. Write the README and do the final acceptance pass.** In `README.md` document: architecture, env vars (`DATABASE_URL`, `DB_SCHEMA`, `ADMIN_SECRET`), how to run migrations, how to run locally (`npm run dev`), how to deploy, how to find the admin URL (`https://<worker-domain>/<ADMIN_SECRET>/`), how to rotate the admin secret (set a new secret and redeploy; the old URL immediately 404s), and the picking algorithm summary. Then run this final checklist and fix anything that fails:

- [ ] `/` returns 404; admin only reachable via the secret URL.
- [ ] User UI is entirely Gujarati; admin UI entirely English; light theme everywhere.
- [ ] Hindu spiritual look (saffron, maroon, gold, ૐ, cream).
- [ ] One visible button on initial user view; number shown (no text); SMK-ID is 6 alphanumeric; accept stores it.
- [ ] No duplicates inside a cycle; cycle restarts after 262; completed cycles counted.
- [ ] Pool window enforced (before start, after end); editing dates re-opens a pool.
- [ ] Each pool has its own unique public URL; multiple pools run independently.
- [ ] Analytics show picked, remaining, percent complete, completed cycles.
- [ ] Pools are a table on desktop and cards on mobile.
- [ ] Concurrency test passes.
- [ ] Everything is committed and pushed.

When every box is checked, the app is complete.
