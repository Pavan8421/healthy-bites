# Healthy Bites — Backend Implementation Plan

Status: ready to implement  
Source of truth: [backend-design.md](./backend-design.md)

Yes. Schema changes go through **Alembic**. SQLAlchemy models describe the tables. Alembic revisions create and change those tables in Postgres. The app does not call `create_all()` in production.

## 1. Outcome

A FastAPI backend that:

- Runs locally with Docker Compose: API + Postgres 16
- Applies schema with `alembic upgrade head`
- Seeds catalog, reviews, admin user, and seed photos
- Serves public shop APIs and JWT-protected admin APIs
- Emails admin through Brevo when configured
- Is ready to deploy on Render free + Neon free

Frontend work starts after this backend is usable.

## 2. Alembic rules

- One Alembic environment under `backend/alembic/`
- `alembic.ini` reads `DATABASE_URL` from the environment
- First revision creates:
  - Postgres enums: `product_type`, `pack_size`, `order_status`
  - `citext` extension
  - tables: `admins`, `products`, `product_prices`, `orders`, `order_items`, `reviews`
  - `order_number_seq` starting at `1001`
- Later schema changes are new revisions, never silent model-only edits
- Local and Render startup run `alembic upgrade head` before the API serves traffic
- Seed data is **not** an Alembic migration. Seeding is a separate idempotent script/startup step after migrate

Commands:

```bash
# create a revision after model changes
alembic revision --autogenerate -m "describe change"

# apply
alembic upgrade head

# inspect
alembic current
alembic history
```

Autogenerate is a starting point. Enums, `citext`, and the order sequence must be checked by hand in the first revision.

## 3. Target layout

```text
backend/
  app/
    main.py
    config.py
    db.py
    security.py
    models/
      __init__.py
      admin.py
      product.py
      order.py
      review.py
    schemas/
      product.py
      order.py
      review.py
      admin.py
    routers/
      public.py
      admin.py
    services/
      catalog.py
      orders.py
      reviews.py
      email.py
    seed.py
  alembic/
    env.py
    versions/
  alembic.ini
  tests/
  seed/photos/
  Dockerfile
  requirements.txt
  .env.example
docker-compose.yml
.gitignore
README.md
```

## 4. Implementation phases

Work in this order. Each phase should leave the API runnable.

### Phase 0 — Repo and local runtime

- Add `.gitignore` for `.env`, `__pycache__`, `.venv`, pytest cache
- Add `backend/requirements.txt`:
  - fastapi, uvicorn, sqlalchemy, alembic, psycopg[binary]
  - pydantic-settings, python-jose or PyJWT, passlib[bcrypt] or pwdlib
  - email-validator, httpx, citext support via SQLAlchemy
  - pytest, pytest-asyncio
- Add `backend/.env.example` with the variables from the design doc
- Add `backend/Dockerfile`:
  - Python 3.12
  - install deps
  - start command binds `0.0.0.0:$PORT`
  - entrypoint runs Alembic, then seed, then uvicorn
- Add root `docker-compose.yml`:
  - `db`: Postgres 16, volume, healthcheck
  - `api`: build `backend/`, depends on healthy db, port 8000
- Add `GET /api/health` returning `{ "status": "ok" }`

Done when: `docker compose up --build` starts API and DB, and `/api/health` works.

### Phase 1 — Settings, DB session, models

- `config.py`: Pydantic settings from env
- `db.py`: engine, session factory, `get_db`
- SQLAlchemy 2 models matching the design:
  - `Admin`
  - `Product` with `deleted_at`
  - `ProductPrice`
  - `Order`, `OrderItem`
  - `Review`
- Unique constraints:
  - `admins.email`
  - `products.slug`
  - `product_prices (product_id, size)`
  - `orders.order_number`
- No `combo_items` table
- No `is_favourite` column

Done when: models import cleanly and match the design schema.

### Phase 2 — Alembic baseline

- `alembic init`
- Point `env.py` at `DATABASE_URL` and model metadata
- Write revision `0001_initial.py`:
  - `CREATE EXTENSION IF NOT EXISTS citext`
  - enums
  - all tables, FKs, indexes, checks (`price_inr > 0`, `quantity >= 1`, rating 1–5)
  - `order_number_seq`
- Run against local Compose Postgres

Done when: `alembic upgrade head` creates the schema, and `\dt` shows the six tables.

### Phase 3 — Seed data

- Extract or add the 13 product photos into `backend/seed/photos/`
- Serve them at `/seed-photos/...`
- Implement `app/seed.py`:
  - if products exist, skip catalog seed
  - insert 13 products + 4 prices each
  - placeholder larger-pack prices as designed
  - seed 4 approved sample reviews
  - upsert admin `tulasivyshnu@gmail.com` from `ADMIN_PASSWORD`
- If `ADMIN_PASSWORD` is missing, skip admin seed and log. Do not invent a committed password.

Done when: a fresh DB has 13 public products, 4 reviews, and admin login works once the password env var is set.

### Phase 4 — Public catalog and reviews

- `GET /api/products` with `type` and `q`
- `GET /api/products/{id}`
- `GET /api/favourites` using the four hardcoded slugs
- `GET /api/reviews` approved only
- `POST /api/reviews` stores `is_approved = false`
- Hide `is_visible = false` and `deleted_at IS NOT NULL`

Done when: shop data can be fetched without auth, and a submitted review does not appear on `GET /api/reviews`.

### Phase 5 — Place order

- `POST /api/orders`
- Validate India phone and 6-digit PIN
- Ignore client prices
- Recalculate totals from `product_prices`
- Snapshot line items
- Generate `HB-` + `nextval('order_number_seq')`
- Delivery `0`
- Reject hidden/deleted/unknown products

Done when: a two-item order returns a server total, and later product price edits do not change that order’s snapshot.

### Phase 6 — Admin auth

- Password hashing
- `POST /api/admin/login`
- JWT access token
- `GET /api/admin/me`
- `POST /api/admin/logout`
- Protect all other `/api/admin/*` routes

Done when: public routes stay open, admin routes return 401 without a token, and login with the seeded admin works.

### Phase 7 — Admin catalog, orders, reviews

- Overview counts and recent orders
- Order list + status filter + detail + status patch
- Product list excluding soft-deleted rows, including hidden
- Create/update product with all four prices, type, description, visibility, `photo_url`
- Soft delete product: set `deleted_at`, keep order snapshots
- Review list filters and approve/hide/delete

Done when: admin can run the redesign flows against the API with a token.

### Phase 8 — Brevo notifications

- `services/email.py` posts to `https://api.brevo.com/v3/smtp/email`
- After order commit: admin new-order email
- After review commit: admin new-review email
- Missing key/from: skip and log
- Brevo error: log and still return success
- Recipient: `ADMIN_NOTIFY_EMAIL` or `ADMIN_EMAIL`

Done when: with no Brevo key, orders/reviews still succeed; with a key, a test order triggers a send attempt.

### Phase 9 — Tests

Use pytest against a test database.

Must cover:

- health
- public product list hides invisible and soft-deleted products
- favourites returns the four seed products
- review submit stays unapproved
- order total is server-calculated
- invalid phone/PIN rejected
- admin login and 401 on protected routes
- product soft delete hides it from public and admin lists
- old order still shows snapshot after product update/delete
- email failure does not roll back order/review

Done when: `pytest` passes in Docker or a local venv.

### Phase 10 — Docs and deploy notes

- Root `README.md`: local Compose, env vars, Alembic, seed, tests
- Render notes: Dockerfile, `PORT`, health path, Neon `DATABASE_URL`, Brevo env
- Confirm CORS origins are configurable

Done when: another developer can run the backend from README alone.

## 5. Suggested first coding slice

If we implement next, the first slice is Phases 0–3:

1. Compose + FastAPI health
2. Models
3. Alembic initial revision
4. Seed catalog/admin/photos

That gives a migrated database and a live `/api/health` before the rest of the APIs.

## 6. Blockers and defaults

| Item | Plan |
|---|---|
| `ADMIN_PASSWORD` | Needed before admin login can be tested. Not committed. |
| `BREVO_API_KEY` / `EMAIL_FROM` | Optional for first local run. Notifications skip until provided. |
| Seed photos | Copy from the redesign assets into `backend/seed/photos/` during Phase 3 |
| Placeholder pack prices | Keep current seed rule until real prices arrive |

## 7. Out of scope for this backend pass

- React frontend
- Vercel deploy
- Combo item tables
- Photo file upload
- Customer emails
- Restore for soft-deleted products
