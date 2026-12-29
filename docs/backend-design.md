# Healthy Bites — Backend Design

Status: agreed for implementation  
Audience: backend implementation  
Related: [frontend-design.md](./frontend-design.md), customer and admin redesigns in `docs/`

## 1. Purpose

Healthy Bites is a small dry-fruit shop. Customers browse products, add pack sizes to a cart, and place a guest order. The shop confirms by call or WhatsApp. There is no customer account and no online payment in the current design.

This document specifies the FastAPI backend, PostgreSQL schema, public and admin APIs, admin email alerts, and local/production runtime. Frontend work starts only after the backend APIs in this document exist.

## 2. Goals and non-goals

### Goals

- Serve the catalog, reviews, checkout, and admin operations shown in the redesign.
- Keep prices, order totals, and review moderation on the server.
- Email the admin when a new order is placed or a new review is written.
- Run locally with Docker Compose (API + Postgres).
- Deploy the API on Render free and the database on Neon free.

### Non-goals for v1

- Customer login, wishlists, or order tracking pages
- Online payment gateways
- Inventory / stock counts
- Multi-admin roles
- Customer confirmation emails or SMS
- Combo composition stored as related products
- Admin-managed favourites
- File upload for product photos
- Delivery fee calculation (delivery is always free)
- Restore UI for soft-deleted products

## 3. Runtime and stack

| Concern | Choice |
|---|---|
| Language | Python 3.12 |
| Framework | FastAPI |
| ORM / migrations | SQLAlchemy 2 + Alembic |
| Validation | Pydantic v2 |
| Auth | Admin JWT (access token) |
| Database | PostgreSQL 16 |
| Email | Brevo HTTPS API |
| Local DB / API | Docker Compose |
| Production API | Render free web service, Docker |
| Production DB | Neon free Postgres |
| Tests | pytest + HTTPX |

The API listens on `0.0.0.0` and the `PORT` environment variable. Production uses Neon `DATABASE_URL`. CORS allows the Vercel frontend origin and local Vite origin.

Render free blocks outbound SMTP ports `25`, `465`, and `587`. Email must use Brevo’s HTTPS API at `https://api.brevo.com/v3/smtp/email`.

Environment variables:

```text
APP_ENV=development|production
DATABASE_URL=postgresql+psycopg://...
JWT_SECRET=...
JWT_EXPIRE_MINUTES=480
CORS_ORIGINS=http://localhost:5173,https://<vercel-app>
ADMIN_EMAIL=tulasivyshnu@gmail.com
ADMIN_PASSWORD=...
ADMIN_NOTIFY_EMAIL=tulasivyshnu@gmail.com
BREVO_API_KEY=...
EMAIL_FROM=...
EMAIL_FROM_NAME=Healthy Bites
PUBLIC_BASE_URL=http://localhost:8000
```

`ADMIN_PASSWORD` and `BREVO_API_KEY` are secrets. They are not committed. The Brevo key will be provided later; until then the API still starts, and notification send is skipped with a log line.

If `ADMIN_NOTIFY_EMAIL` is unset, notifications go to `ADMIN_EMAIL`.

## 4. Domain model

### 4.1 Catalog

- A **product** is either `single` or `combo`. Admin chooses Type. The shop filters All / Single / Combos from this field.
- A combo is a normal product with `type = combo` and a name such as `Combo: Pumpkin seeds + Dates`. Combo contents are **not** stored in a separate table.
- Packing copy for combos, for example `Packed separately: 2 packs, 50 g each`, is stored in `short_description`.
- Every product is sold in four pack sizes: `100g`, `250g`, `500g`, `1kg`.
- Each size has its own rupee price. Prices are whole rupees.
- `is_visible` maps to the admin “Show in shop” toggle. Hidden products stay in admin and in old orders, and disappear from the public catalog.
- Soft delete sets `deleted_at`. Soft-deleted products are hidden from the shop and from the admin product list. There is no restore screen in v1. Rows stay in the database.
- There is no `is_favourite` column. Home-page “Everyday favourites” are the four seeded products: Almonds, Raisins, Pumpkin Seeds, Dates. The public favourites endpoint returns those products by slug if they are visible and not deleted.
- Each product has one photo URL. Seed products use photos shipped with the repo. Later, admin pastes a public image URL, for example a direct Google Drive image link. The backend stores the URL only.

### 4.2 Cart and checkout

The cart lives in the browser. The backend does not persist carts.

`POST /api/orders` receives line items as `{ product_id, size, quantity }`. The server:

1. Loads visible, non-deleted products and the matching size price.
2. Rejects unknown, hidden, deleted, or invalid lines.
3. Recalculates subtotal. Delivery is `0`. Total equals subtotal.
4. Snapshots product name, size, unit price, quantity, and line total onto `order_items`.
5. Creates the order as `new` and returns the public order number, for example `HB-1042`.
6. Sends an admin notification email. If Brevo fails, the order is still saved.

Later product edits or deletes must not change historical order lines.

### 4.3 Orders

Statuses, matching the admin UI:

| API value | Admin label |
|---|---|
| `new` | New |
| `confirmed` | Confirmed |
| `packed` | Packed |
| `out_for_delivery` | Out for delivery |
| `delivered` | Delivered |
| `cancelled` | Cancelled |

Admin may set any status. There is no enforced workflow in v1, because the design lets the admin pick a status directly.

Dashboard counts:

- **New orders**: status `new`
- **In progress**: `confirmed` + `packed` + `out_for_delivery`
- **Delivered**: status `delivered`
- **Delivered sales**: sum of totals for `delivered` orders

Cancelled orders are excluded from delivered sales.

### 4.4 Reviews

Customers submit name, rating `1–5`, and text. New reviews are stored as `is_approved = false`. The home page shows only approved reviews. Admin can approve, hide, or delete.

After a review is saved, the backend emails the admin. If Brevo fails, the review is still saved.

### 4.5 Admin

One admin user is seeded:

- Email: `tulasivyshnu@gmail.com`
- Password: from `ADMIN_PASSWORD`, hashed. The password will be provided separately and must not be committed.

There is no public registration.

### 4.6 Admin email alerts

Send through Brevo after a successful commit:

**New order**

- Subject: `New order HB-1001`
- Body includes order number, customer name, email, phone, address, PIN, remarks, line items, and total

**New review**

- Subject: `New review from {name}`
- Body includes name, rating, and review text

Rules:

- Recipient: `ADMIN_NOTIFY_EMAIL`, else `ADMIN_EMAIL`
- From: verified Brevo sender in `EMAIL_FROM` / `EMAIL_FROM_NAME`
- If `BREVO_API_KEY` or `EMAIL_FROM` is missing, skip send and log
- If Brevo returns an error, log it and still return success for the order or review
- Customer emails are out of scope for v1

## 5. Database schema

All money columns are integers in rupees. Timestamps are `timestamptz`.

### `admins`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| email | citext unique | seeded as `tulasivyshnu@gmail.com` |
| password_hash | text | |
| created_at | timestamptz | |

### `products`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text | e.g. `Almonds (Badam)` |
| slug | text unique | |
| type | enum `single`, `combo` | |
| short_description | text | packing note for combos |
| photo_url | text nullable | seed path or public image URL |
| is_visible | boolean | default true |
| deleted_at | timestamptz nullable | soft delete |
| created_at / updated_at | timestamptz | |

Public catalog queries require `is_visible = true` and `deleted_at IS NULL`.  
Admin product lists also hide rows with `deleted_at` set.

### `product_prices`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| product_id | uuid FK products | |
| size | enum `100g`, `250g`, `500g`, `1kg` | |
| price_inr | integer | `> 0` |
| unique | `(product_id, size)` | every product must have all four sizes |

### `orders`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| order_number | text unique | `HB-` + sequence, starting at `HB-1001` |
| status | order status enum | default `new` |
| customer_name | text | |
| customer_email | text | |
| customer_phone | text | |
| delivery_address | text | |
| pin_code | text | |
| remarks | text nullable | |
| subtotal_inr | integer | |
| delivery_inr | integer | always `0` in v1 |
| total_inr | integer | |
| created_at / updated_at | timestamptz | |

### `order_items`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| order_id | uuid FK orders | |
| product_id | uuid nullable FK products | kept on soft delete; set null only if a row is ever hard-removed |
| product_name | text | snapshot |
| product_type | enum | snapshot |
| size | size enum | snapshot |
| unit_price_inr | integer | snapshot |
| quantity | integer | `>= 1` |
| line_total_inr | integer | `unit_price_inr * quantity` |

### `reviews`

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| customer_name | text | |
| rating | smallint | 1–5 |
| body | text | |
| is_approved | boolean | default false |
| created_at | timestamptz | |

### Sequence

`order_number_seq` generates the numeric part of `HB-1001`, `HB-1002`, …

There is no `combo_items` table.

## 6. Seed catalog

Seed these 13 products as visible. Keep the current redesign prices. 100 g prices are real. Almonds also have redesign prices for larger sizes. Other 250 g / 500 g / 1 kg prices stay as placeholders until updated later.

Placeholder rule for non-almond larger sizes: `250g = 2.1 × 100g`, `500g = 4 × 100g`, `1kg = 8 × 100g`, rounded to the nearest rupee. Almonds use `140 / 300 / 600 / 1200`.

| Product | Type | 100 g | Short description |
|---|---|---|---|
| Almonds (Badam) | single | 140 | Single pack |
| Raisins (Kishmish) | single | 70 | Single pack |
| Pumpkin Seeds | single | 80 | Single pack |
| Watermelon Seeds | single | 90 | Single pack |
| Sunflower Seeds | single | 50 | Single pack |
| Dates (Seedless & Unsweetened) | single | 40 | Single pack |
| Cocoa Nibs (Raw chocolate nibs) | single | 150 | Single pack |
| Combo: Pumpkin seeds + Dates | combo | 60 | Packed separately: 2 packs, 50 g each |
| Combo: Sunflower + Pumpkin seeds + Almonds | combo | 90 | Packed separately: 3 packs, about 33 g each |
| Combo: Almonds + Raisins + Pumpkin + Watermelon seeds | combo | 90 | Packed separately: 4 packs, 25 g each |
| Combo: Sunflower + Pumpkin seeds + Almonds + Dates | combo | 80 | Packed separately: 4 packs, 25 g each |
| Combo: Raisins + Sunflower + Pumpkin seeds + Almonds + Dates | combo | 80 | Packed separately: 5 packs, 20 g each |
| Combo: Raisins + Sunflower + Pumpkin seeds + Almonds + Dates + Watermelon | combo | 80 | Packed separately: 6 packs, about 17 g each |

The combo packing notes above are for the default 100 g size shown on first paint. The shop may still display `short_description` as stored. Admin can edit that text.

In development only, seed four approved sample reviews from the redesign so the home page is not empty. Seed photos ship with the repo under `backend/seed/photos/` and are served as static files.

Home favourites, in order:

1. Almonds (Badam)
2. Raisins (Kishmish)
3. Pumpkin Seeds
4. Dates (Seedless & Unsweetened)

## 7. API

Base path: `/api`  
JSON only.  
Errors: `{ "detail": "..." }` with standard HTTP codes.

### 7.1 Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness for Render |
| GET | `/api/products` | Visible, non-deleted products. Query: `type=single\|combo`, `q=` search |
| GET | `/api/products/{id}` | One visible product with all size prices |
| GET | `/api/favourites` | The four home products, if still public |
| GET | `/api/reviews` | Approved reviews, newest first |
| POST | `/api/reviews` | Submit a review; stored unapproved; admin emailed |
| POST | `/api/orders` | Place a guest order; admin emailed |

#### `GET /api/products` item shape

```json
{
  "id": "uuid",
  "name": "Almonds (Badam)",
  "slug": "almonds-badam",
  "type": "single",
  "short_description": "Single pack",
  "photo_url": "http://localhost:8000/seed-photos/almonds.jpg",
  "prices": {
    "100g": 140,
    "250g": 300,
    "500g": 600,
    "1kg": 1200
  }
}
```

#### `POST /api/orders` request

```json
{
  "customer_name": "Asha",
  "customer_email": "asha@example.com",
  "customer_phone": "9876543210",
  "delivery_address": "Street, City",
  "pin_code": "560001",
  "remarks": "Evening delivery, please.",
  "items": [
    { "product_id": "uuid", "size": "250g", "quantity": 1 }
  ]
}
```

Response includes `order_number`, `total_inr`, `status`, and snapshot line items.

Validation:

- Name, email, phone, address, PIN required
- Email format
- Phone: 10-digit Indian mobile, optional `+91` prefix stored normalized
- PIN: 6 digits
- Quantity 1–20 per line
- At least one item
- Remarks optional, max 500 chars

The client must not send prices. Totals from the server win.

### 7.2 Admin auth

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/admin/login` | `{ email, password }` → `{ access_token, token_type, admin }` |
| GET | `/api/admin/me` | Current admin |
| POST | `/api/admin/logout` | Client discards token; endpoint exists for symmetry |

Admin routes require `Authorization: Bearer <token>`.

### 7.3 Admin operations

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/admin/overview` | Counts, delivered sales, recent orders |
| GET | `/api/admin/orders` | List. Query: `status=` |
| GET | `/api/admin/orders/{id}` | Detail |
| PATCH | `/api/admin/orders/{id}` | `{ "status": "confirmed" }` |
| GET | `/api/admin/products` | Non-deleted products, including hidden |
| POST | `/api/admin/products` | Create product + prices |
| PATCH | `/api/admin/products/{id}` | Update fields, prices, visibility, `photo_url` |
| DELETE | `/api/admin/products/{id}` | Soft delete; order snapshots kept |
| GET | `/api/admin/reviews` | Query: `filter=all\|shown\|hidden` |
| PATCH | `/api/admin/reviews/{id}` | `{ "is_approved": true }` |
| DELETE | `/api/admin/reviews/{id}` | Delete |

Product create/update rules:

- All four size prices required
- `type` is `single` or `combo`
- `short_description` required
- `photo_url` optional; if present it must be an `http`/`https` URL or a known seed path
- Soft-deleted products cannot be fetched or edited through admin APIs in v1

## 8. Project layout

```text
backend/
  app/
    main.py
    config.py
    db.py
    models/
    schemas/
    routers/
      public.py
      admin.py
    services/
      email.py
    security.py
  alembic/
  tests/
  seed/
    photos/
  Dockerfile
  requirements.txt
docker-compose.yml
```

Local Compose services: `db` (Postgres 16) and `api`. On API start: wait for DB, run Alembic, seed if empty.

## 9. Security

- Hash admin passwords with bcrypt or argon2
- JWT signed with `JWT_SECRET`
- CORS restricted to known frontend origins
- Public order create is rate-limited lightly if easy; otherwise rely on validation
- Do not return password hashes
- Do not commit `ADMIN_PASSWORD` or `BREVO_API_KEY`
- SQL through the ORM only
- Admin photo field accepts URLs only; no arbitrary file write in v1

## 10. Deployment

### Local

```text
docker compose up --build
API: http://localhost:8000
Postgres: localhost:5432
```

### Production

1. Create Neon free project and copy `DATABASE_URL`.
2. Create a Brevo account, verify the sender, and create an API key.
3. Create Render free web service from `backend/Dockerfile`.
4. Set env vars, including `CORS_ORIGINS` with the Vercel URL, `BREVO_API_KEY`, and `EMAIL_FROM`.
5. Health check path: `/api/health`.

Free-tier constraints the implementation must tolerate:

- Render free API sleeps after idle time
- Render free cannot send SMTP; use Brevo HTTPS
- Neon free compute sleeps and has a monthly compute-hour cap

Seed photos are served by the API from the repo, so they survive Render restarts. Later photo changes are external URLs, not files on Render disk.

## 11. Backend delivery order

1. Scaffold FastAPI, settings, Docker Compose, health check
2. Models, Alembic, seed data and seed photos
3. Public catalog, favourites, reviews
4. Place order with server-side pricing
5. Admin login and JWT
6. Admin overview, orders, products, reviews
7. Brevo admin emails for new orders and reviews
8. pytest coverage for pricing, checkout validation, auth, review moderation, and soft delete
9. Render + Neon + Brevo deploy notes in README

## 12. Decisions

| Topic | Decision |
|---|---|
| Larger pack prices | Keep current seed/placeholder prices; update later |
| Admin login email | `tulasivyshnu@gmail.com` |
| Admin password | Provided later via `ADMIN_PASSWORD` |
| Photos | Seed photos now; later paste a public image URL |
| Favourites | Hardcoded four home products; no DB flag |
| Phone / PIN | India 10-digit mobile and 6-digit PIN |
| Product delete | Soft delete; hidden from shop and admin; no restore UI |
| Combos | `type = combo` plus name/description; no `combo_items` table |
| Notifications | Brevo email to admin on new order and new review |
| Notify inbox | `ADMIN_NOTIFY_EMAIL`, default `tulasivyshnu@gmail.com` |
| Brevo key | Provided later |
| Email failure | Log and still save the order or review |
