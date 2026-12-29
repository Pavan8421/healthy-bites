# Healthy Bites

Shop and admin for Healthy Bites: React frontend, FastAPI, PostgreSQL, and Alembic.

This README covers running the backend and frontend locally, plus migrating, seeding, testing, and deploying the API.

## Stack

- React 19, Vite, TypeScript, React Router
- Python 3.12 / FastAPI
- PostgreSQL 16
- SQLAlchemy 2 + Alembic
- Docker Compose for local Postgres, and optionally the API
- Brevo HTTPS API for admin email alerts

## Local setup

Postgres is published on **5433** so it does not clash with a local Postgres already using 5432.

### 1. Start the database

```bash
docker compose up -d db
```

### 2. Create a local env file

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

- Set `ADMIN_PASSWORD` before seeding the admin user
- Leave `BREVO_API_KEY` empty until email alerts are ready
- Keep `DATABASE_URL` on `localhost:5433` when the API runs on the host

`ADMIN_PASSWORD` and `BREVO_API_KEY` are secrets. Do not commit `.env`.

### 3. Run the API in a virtualenv

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m app.seed
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Health check: [http://localhost:8000/api/health](http://localhost:8000/api/health)

Seed photos: [http://localhost:8000/seed-photos/almonds.svg](http://localhost:8000/seed-photos/almonds.svg)

### Full Docker Compose

To run API + Postgres together:

```bash
ADMIN_PASSWORD='your-admin-password' docker compose up --build
```

The API container talks to Postgres as `db:5432`. Host port 8000 serves the API. Compose reads `ADMIN_PASSWORD`, `JWT_SECRET`, and Brevo values from the shell environment. If `ADMIN_PASSWORD` is empty, catalog seed still runs and admin seed is skipped.

## Frontend

Start the API first. The Vite dev server proxies `/api` and `/seed-photos` to `http://localhost:8000`.

```bash
cd frontend
npm install
npm run dev
```

Shop: [http://localhost:5173](http://localhost:5173)  
Admin: [http://localhost:5173/admin/login](http://localhost:5173/admin/login)

Admin login uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`. The cart stays in the browser.

Local frontend env is optional. Copy `frontend/.env.example` only if you need it. Leave `VITE_API_BASE_URL` empty so the Vite proxy is used. Do not put the admin password in frontend code or env files.

## Environment variables

| Variable | Purpose |
|---|---|
| `APP_ENV` | `development` or `production` |
| `DATABASE_URL` | SQLAlchemy URL, `postgresql+psycopg://...` |
| `JWT_SECRET` | Admin token signing secret |
| `JWT_EXPIRE_MINUTES` | Token lifetime, default `480` |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `ADMIN_EMAIL` | Seeded admin login email |
| `ADMIN_PASSWORD` | Admin password used by seed; not committed |
| `ADMIN_NOTIFY_EMAIL` | Alert inbox; defaults to `ADMIN_EMAIL` |
| `BREVO_API_KEY` | Brevo API key; empty skips email send |
| `EMAIL_FROM` | Verified Brevo sender |
| `EMAIL_FROM_NAME` | Sender display name |
| `PUBLIC_BASE_URL` | Public API origin used in seed photo URLs |
| `PORT` | API listen port |

CORS is configurable through `CORS_ORIGINS`. Example:

```text
CORS_ORIGINS=http://localhost:5173,https://your-app.vercel.app
```

## Alembic

Schema changes go through Alembic. Do not use `create_all()` for deploys.

```bash
cd backend
source .venv/bin/activate
alembic upgrade head
alembic current
alembic revision --autogenerate -m "describe change"
```

Local and Render startup run `alembic upgrade head` before serving traffic.

## Seed

Seed is separate from migrations and is safe to re-run:

```bash
cd backend
source .venv/bin/activate
python -m app.seed
```

- Inserts 13 products if the products table is empty
- Inserts 4 approved sample reviews only when `APP_ENV=development` and the reviews table is empty
- Seeds admin `tulasivyshnu@gmail.com` only when `ADMIN_PASSWORD` is set
- Photo files live in `backend/seed/photos/` and are served at `/seed-photos/...`

## Tests

Tests use a separate database, `healthy_bites_test`, on the Compose Postgres instance.

```bash
docker compose up -d db
cd backend
source .venv/bin/activate
pytest
```

The suite covers health, catalog visibility, favourites, review moderation, server-side order totals, phone/PIN validation, admin auth, soft delete, order snapshots, and email-failure rollback.

## API overview

Public:

- `GET /api/health`
- `GET /api/products`, `GET /api/products/{id}`, `GET /api/favourites`
- `GET /api/reviews`, `POST /api/reviews`
- `POST /api/orders`

Admin, JWT required except login:

- `POST /api/admin/login`
- `GET /api/admin/me`, `POST /api/admin/logout`
- Overview, orders, products, and reviews under `/api/admin/...`

Send the token as `Authorization: Bearer <token>`.

## Render + Neon deploy

1. Create a Neon free project and copy the connection string.
2. Convert it to a SQLAlchemy URL if needed:

   ```text
   postgresql+psycopg://USER:PASSWORD@HOST/DB?sslmode=require
   ```

3. Create a Brevo account, verify `EMAIL_FROM`, and create an API key.
4. Create a Render free web service from this repo:
   - Root directory: `backend`
   - Runtime: Docker
   - Dockerfile: `backend/Dockerfile`
   - Health check path: `/api/health`
5. Set Render environment variables:
   - `APP_ENV=production`
   - `DATABASE_URL` from Neon
   - `JWT_SECRET` to a long random value
   - `CORS_ORIGINS` to the Vercel frontend URL
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NOTIFY_EMAIL`
   - `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`
   - `PUBLIC_BASE_URL` to the Render service URL
   - `PORT` is provided by Render

On boot, the container waits for Postgres, runs Alembic, seeds if needed, then starts Uvicorn on `$PORT`.

Free-tier notes:

- Render free sleeps after idle time; the first request can be slow
- Render free blocks SMTP ports, so email uses `https://api.brevo.com/v3/smtp/email`
- Neon free compute also sleeps and has a monthly compute-hour cap
- Seed photos ship in the image; later product photos should be public `https` URLs, not files on Render disk

If Brevo is unset or returns an error, the order or review is still saved.
