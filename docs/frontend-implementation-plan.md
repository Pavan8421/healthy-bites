# Healthy Bites — Frontend Implementation Plan

Status: ready to implement  
Source of truth: [frontend-design.md](./frontend-design.md)  
API contract: [backend-design.md](./backend-design.md)

Work on the frontend first. Local UI talks to the already-running FastAPI backend. API polish and production deployment come after the frontend is usable locally.

## 1. Outcome

A React site that:

- Matches the customer and admin redesigns on desktop and mobile
- Serves shop and `/admin` from one Vite app
- Reads catalog, reviews, orders, and admin data only from the FastAPI backend
- Keeps cart state in the browser
- Runs locally against `http://localhost:8000`

This pass does **not** deploy Vercel, Render, or Neon. Those stay for a later deploy step.

## 2. Locked implementation choices

These follow the design doc, with the remaining either/or items decided for v1:

| Topic | Choice |
|---|---|
| App location | `frontend/` |
| Stack | React 19, Vite, TypeScript, React Router |
| Styling | Plain CSS with shared tokens in `src/styles/` |
| Fonts | Fraunces + DM Sans |
| HTTP | Small `fetch` wrapper in `src/api/` |
| Local API access | Vite proxy `/api` and `/seed-photos` to `http://localhost:8000` |
| Production API access | Later, via `VITE_API_BASE_URL` |
| Cart | `localStorage`, lines `{ productId, size, quantity }` |
| Admin session | JWT in `localStorage` |
| Admin password | Never stored in frontend code |
| Breakpoint | 768 px |

Local backend CORS already allows `http://localhost:5173`.

## 3. Target layout

```text
frontend/
  src/
    api/
      client.ts
      catalog.ts
      orders.ts
      reviews.ts
      admin.ts
    components/
    layouts/
      ShopLayout.tsx
      AdminLayout.tsx
    pages/shop/
      HomePage.tsx
      ShopPage.tsx
      CartPage.tsx
      CheckoutPage.tsx
      OrderPlacedPage.tsx
    pages/admin/
      LoginPage.tsx
      OverviewPage.tsx
      OrdersPage.tsx
      OrderDetailPage.tsx
      ProductsPage.tsx
      ProductFormPage.tsx
      ReviewsPage.tsx
    cart/
      CartContext.tsx
      storage.ts
    styles/
      tokens.css
      global.css
    App.tsx
    main.tsx
  public/
  index.html
  vite.config.ts
  package.json
  tsconfig.json
  .env.example
```

## 4. API usage

The frontend uses the existing backend. It does not recompute pack prices or order totals except to display the selected size and a cart preview. Checkout still sends only `{ product_id, size, quantity }`. The create-order response is the source of truth for the confirmation page.

| Screen | API |
|---|---|
| Home favourites | `GET /api/favourites` |
| Home / shop reviews | `GET /api/reviews` |
| Review form | `POST /api/reviews` |
| Shop | `GET /api/products?type=&q=` |
| Cart refresh | `GET /api/products` |
| Checkout | `POST /api/orders` |
| Admin login | `POST /api/admin/login` |
| Admin guard | `GET /api/admin/me` |
| Admin logout | `POST /api/admin/logout` |
| Overview | `GET /api/admin/overview` |
| Orders | `GET /api/admin/orders?status=` |
| Order detail | `GET /api/admin/orders/{id}` |
| Order status | `PATCH /api/admin/orders/{id}` |
| Products | `GET /api/admin/products` |
| Add product | `POST /api/admin/products` |
| Edit product | `GET/PATCH /api/admin/products/{id}` |
| Delete product | `DELETE /api/admin/products/{id}` |
| Reviews admin | `GET /api/admin/reviews?filter=` |
| Show / hide review | `PATCH /api/admin/reviews/{id}` |
| Delete review | `DELETE /api/admin/reviews/{id}` |

Show API `detail` text on form errors. If the first request is slow, keep a loading state.

## 5. Implementation phases

Work in this order. Each phase should leave the app runnable with `npm run dev`.

### Phase 0 — Vite app and local proxy

- Scaffold `frontend/` with Vite, React 19, and TypeScript
- Add React Router
- Add `frontend/.env.example` with `VITE_API_BASE_URL=` empty for local proxy use
- Proxy `/api` and `/seed-photos` to `http://localhost:8000`
- Ignore `frontend/node_modules`, `frontend/dist`, and local env files
- Confirm the backend health check from the Vite origin

Done when: `npm run dev` serves a blank Healthy Bites shell on `http://localhost:5173`, and `/api/health` works through the proxy.

### Phase 1 — Tokens, fonts, and layouts

- Add redesign tokens, global CSS, and Google fonts
- Shop layout: top bar with Healthy Bites, Home, Shop all, Cart · n
- Admin layout shell: desktop sidebar, mobile top tabs later
- Shared helpers: `formatInr`, loading, and error states
- Route table for shop and admin paths, with placeholder pages

Done when: shop and admin layouts render with the redesign colors and fonts, and cart count can show `0`.

### Phase 2 — Catalog, home, and shop

- `GET /api/favourites`, `GET /api/products`, `GET /api/reviews`
- Home: banner, hero, CTAs, favourites, combo story, three steps, approved reviews, footer
- Shop: All / Single / Combos, search, product cards, size chips, default 100 g
- `/shop?type=combo` from the home CTA
- Optional product hash/id so mobile Choose can land on that card
- Desktop favourite Add; mobile favourite Choose → shop
- Placeholder larger-pack prices shown as returned by the API

Done when: home and shop show live seed products and approved reviews, and filters/search hit the API.

### Phase 3 — Cart

- Persist cart lines in `localStorage`
- Add from home/shop; same product + size increases quantity
- After add, button can read `Added ✓`
- Cart page: photo, name, size, unit price, stepper, line total
- Empty state and Add more items
- Refresh prices from `GET /api/products` and drop lines whose product is no longer public
- Header count is the sum of quantities
- Summary: subtotal, Delivery Free, total, Place order

Done when: adding, changing quantity, and reloading the page keep the cart, and hidden products disappear from it.

### Phase 4 — Checkout and order placed

- Checkout form: name, email, phone, address, PIN, optional remarks
- Client checks matching the API: Indian mobile, optional `+91`, 6-digit PIN
- Copy: “We will call or WhatsApp you to confirm before dispatch.”
- `POST /api/orders` with cart ids/sizes/qty only
- On success, clear cart and go to `/order/:orderNumber`
- Confirmation uses the create-order response: `Order #HB-… · ₹…`
- Continue shopping → `/shop`
- Keep the last order response in session storage so a refresh of the confirmation page still works

Done when: a two-item checkout creates a real order and the confirmation page shows the server total.

### Phase 5 — Customer reviews

- Home feedback form: stars, name, review
- `POST /api/reviews`
- After submit: “Thank you! Your review will appear here once we approve it.”
- Public list still shows approved reviews only

Done when: a submitted review does not appear on the home page until it is approved.

### Phase 6 — Admin login and guard

- `/admin/login`: email, password, Log in, simple error
- Store `access_token` from `POST /api/admin/login`
- Send `Authorization: Bearer …` on admin calls
- Protect all `/admin/*` except login
- If `GET /api/admin/me` fails, redirect to login
- Logout clears the token and calls `POST /api/admin/logout`

Done when: unauthenticated admin URLs go to login, and a valid login opens the admin shell.

### Phase 7 — Admin overview, orders, products, reviews

- Overview cards and recent orders
- Orders list with status chips and View
- Order detail: customer block, snapshot items, status picker for all six statuses
- Products list: count, photo, name, type, `₹{100g} / 100 g`, Edit, Delete
- Delete confirm: “Delete {name}? This cannot be undone.”
- Add/edit form: name, type, short description, four prices, Show in shop, photo URL
- No combo-item picker and no file upload
- Reviews: `{n} reviews · {n} shown on home`, All / Shown / Hidden, Show on home, Delete

Done when: admin can run the redesign flows against the live API with a token.

### Phase 8 — Mobile pass

- Check customer boards around 390 px: home, shop, cart, checkout, order placed
- Check admin boards: login, overview, orders, detail, products, add/edit, reviews
- Shop cards stack in one column
- Admin mobile uses top tabs + Log out
- Favourite Choose path still opens the matching shop card

Done when: the main shop and admin flows are usable on a phone-width viewport and still match the redesign.

### Phase 9 — Local frontend notes

- Update the root `README.md` with frontend install and `npm run dev`
- Keep backend startup notes as they are
- Do not add Vercel or production env setup in this pass

Done when: another developer can run backend + frontend locally from the README.

## 6. Suggested first coding slice

If we implement next, the first slice is Phases 0–2:

1. Vite app and proxy
2. Tokens, fonts, layouts
3. Home and shop from live APIs

That gives a visible storefront before cart, checkout, and admin.

## 7. Local run during frontend work

Backend stays as it is now:

```bash
docker compose up -d db
cd backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Shop: `http://localhost:5173`  
Admin: `http://localhost:5173/admin/login`

## 8. Later, after frontend

Not part of this frontend coding pass:

- API tweaks found while building the UI
- Real larger-pack prices
- Remaining product photos
- Brevo API key and live admin emails
- Vercel frontend deploy
- Render + Neon backend deploy

## 9. Out of scope

- Customer accounts
- Payment UI
- Product detail page
- Customer order tracking
- CMS for home-page marketing copy
- Admin UI for favourites
- Combo item picker
- Product photo file upload
- Restore screen for deleted products
- Customer email receipts
