# Samuh Parayan (સમૂહ પારાયણ)

A group Vachanamrut reading (parayan) web application built with **Cloudflare Workers**, **vanilla HTML/CSS/JavaScript (ES modules)**, and **PostgreSQL**. Each parayan has a public link; devotees open it, receive a Vachanamrut to read, and confirm with their SMK-ID. Admins create and track parayans from a private dashboard.

> Formerly "Vachanamrut Pool". Internal identifiers (the Cloudflare worker name `vachanamrut-pool`, the `vachanamrut_pool` database schema, and the code's `pool` naming) are intentionally unchanged so existing deployments, links and data keep working.

## Architecture

- **Backend (`backend/src/`)**: Cloudflare Worker (`wrangler.toml` with `nodejs_compat` and `run_worker_first = true`) serving both JSON API routes and static frontend assets via `env.ASSETS`.
- **Frontend (`frontend/`)**:
  - `user/`: Public parayan page (`/p/:slug`), Gujarati by default with an English toggle. Built around the Ghanshyam Maharaj library painting (`user/img/`), with the Prerak's photo, a number-drawing reveal, Read / Share / Get another actions, and a group progress ring.
  - `admin/`: English-only Samuh Parayan admin dashboard reachable solely at `/<ADMIN_SECRET>/`.
  - `shared/theme.css` & `404.html`: Shared light theme (used by admin and 404) and neutral 404 page returned for `/` and any unknown/unauthorized path.
- **Database (`backend/migrations/`)**: Dedicated PostgreSQL schema (`vachanamrut_pool` by default, configured via `DB_SCHEMA`) with `pools`, `assignments`, and `schema_migrations`.
- **Data (`list.json`)**: Array of 262 Gujarati Vachanamrut titles (validated at Worker startup in `backend/src/data.js`).

## Public API

- `GET /api/p/:slug`: parayan name, status, dates, timezone, and `progress` (`total`, `round`, `roundTaken`, `readings`, `devotees`; aggregate counts only, never SMK-IDs).
- `POST /api/p/:slug/pick`: reserve a random Vachanamrut for 10 minutes.
- `POST /api/p/:slug/confirm`: confirm the reservation with an SMK-ID.

## Environment Variables & Secrets

| Variable | Where | Description |
| --- | --- | --- |
| `DATABASE_URL` | `backend/.env` (CLI scripts), `backend/.dev.vars` (local dev), Wrangler secret (prod) | PostgreSQL connection string |
| `DB_SCHEMA` | `backend/.env`, `backend/.dev.vars`, `backend/wrangler.toml` (`[vars]`) | Dedicated schema name (must match `/^[a-z_][a-z0-9_]*$/`) |
| `ADMIN_SECRET` | `backend/.dev.vars` (local dev), Wrangler secret (prod) | Secret URL path segment for the admin UI & API |

## Setup & Local Development

1. **Install dependencies**:
   ```bash
   cd backend
   npm install
   ```
2. **Configure local environment**:
   - Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `DB_SCHEMA`.
   - Copy `backend/.dev.vars.example` to `backend/.dev.vars` and set `DATABASE_URL`, `DB_SCHEMA`, and a random 48-hex-char `ADMIN_SECRET`:
     ```bash
     node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
     ```
3. **Run database migrations**:
   ```bash
   cd backend
   npm run migrate
   ```
4. **Start local dev server**:
   ```bash
   cd backend
   npm run dev
   ```
   - Admin URL: `http://127.0.0.1:8787/<ADMIN_SECRET>/`
   - Public `/` returns `404`.
5. **Run the concurrency & edge-case test suite** (with `npm run dev` running):
   ```bash
   cd backend
   npm run test:concurrency
   ```

## Production Deployment

1. Provision a publicly reachable PostgreSQL database and create a Cloudflare Hyperdrive config (`npx wrangler hyperdrive create ...`). Uncomment and populate the `[[hyperdrive]]` block in `backend/wrangler.toml`.
2. Run migrations against the production database (`npm run migrate` with production `DATABASE_URL`).
3. Set production secrets:
   ```bash
   cd backend
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put ADMIN_SECRET
   ```
4. Deploy:
   ```bash
   cd backend
   npm run deploy
   ```

## Admin URL & Rotating `ADMIN_SECRET`

- **Admin URL**: `https://<worker-domain>/<ADMIN_SECRET>/`
- **Rotating the secret**: Run `npx wrangler secret put ADMIN_SECRET` with a new secret and redeploy (`npm run deploy`). The previous admin URL immediately returns `404`.

## Picking Algorithm Summary

1. Inside a PostgreSQL transaction, `pickNumber` acquires `pg_advisory_xact_lock(hashtextextended(pool_id::text, 0))` to serialize picks per parayan.
2. Stale `reserved` rows older than 10 minutes are deleted.
3. The highest `cycle` (round) for the parayan is checked; if all 262 numbers in that cycle are used (`reserved` + `confirmed`), `cycle` increments by 1.
4. A random unused number in `1..262` is selected via `generate_series(1, 262)` and inserted with `status = 'reserved'` and a UUID `reservation_token`.
5. Confirming (`POST /api/p/:slug/confirm`) re-checks the parayan's time window against DB `now()`, validates the 6-character alphanumeric SMK-ID, and updates the row to `confirmed` (backed by `UNIQUE (pool_id, cycle, number)`).
