# Healthy Bites — Frontend Design

Status: agreed for implementation  
Audience: frontend implementation, after backend APIs exist  
Related: [backend-design.md](./backend-design.md), customer and admin redesigns in `docs/`

## 1. Purpose

Build a React site that matches the Healthy Bites customer and admin redesigns. The frontend talks only to the FastAPI backend. It does not own prices, order totals, review approval, or admin notification emails.

Backend work comes first. This document is the frontend contract so API shapes stay aligned.

## 2. Stack

| Concern | Choice |
|---|---|
| UI | React 19 |
| Bundler | Vite |
| Routing | React Router |
| Language | TypeScript |
| Styling | CSS modules or plain CSS using the redesign tokens |
| HTTP | `fetch` wrapper |
| Cart | Browser `localStorage` |
| Admin session | JWT in `localStorage` or memory + `sessionStorage` |
| Hosting | Vercel Hobby for preview; production plan as needed later |

One React app serves both the shop and `/admin`.

Local: `frontend/` on Vite, proxy `/api` to `http://localhost:8000`.  
Production: Vercel frontend, `VITE_API_BASE_URL` pointing at the Render API.

## 3. Visual system

Match the redesign, including desktop and mobile boards.

| Token | Value |
|---|---|
| Page background | `#FAF6EC` |
| Card / surface | `#FFFFFF` |
| Border | `#EDE5D0` |
| Input border | `#D9CFB4` |
| Text | `#2B1D16` |
| Muted text | `#5F6355` |
| Primary green | `#23402B` |
| Accent green | `#4F7A3A` |
| Star / gold | `#B7790A` |
| Heading font | Fraunces |
| Body font | DM Sans |

Layout:

- Max content width around 1280 px on desktop
- Mobile boards around 390 px
- Sticky or simple top bar: Healthy Bites, Home, Shop all, Cart · n
- Admin desktop: left sidebar. Admin mobile: top tabs + Log out
- Buttons and chips use the green selected state from the redesign
- Product cards show photo, name, pack note, size chips, price, Add

Currency display: `₹140`, with Indian grouping if a total reaches thousands.

## 4. Customer app

No login. Cart is local.

### 4.1 Routes

| Path | Screen |
|---|---|
| `/` | Home |
| `/shop` | All products |
| `/cart` | Cart |
| `/checkout` | Checkout |
| `/order/:orderNumber` | Order placed |

### 4.2 Home

Content from the redesign:

- Banner: Free delivery on every order
- Hero: Good things come in small bites.
- CTAs: Shop all products, See combos (`/shop?type=combo`)
- Everyday favourites from `GET /api/favourites`
- For now those four products are Almonds, Raisins, Pumpkin Seeds, Dates. There is no admin control for favourites in v1.
- Combo story: packs kept separate
- Three steps: Choose, Order, Confirm
- Approved reviews from `GET /api/reviews`
- Feedback form: stars, name, review
- After submit: “Thank you! Your review will appear here once we approve it.”
- Footer: © 2026 Healthy Bites

Desktop favourite cards use Add. Mobile favourite cards use Choose and go to shop with that product in view, matching the mobile redesign.

### 4.3 Shop

- Title: All products
- Filters: All, Single, Combos, using product `type`
- Search field from the HTML redesign: “Search almonds, seeds…”
- Each card: photo, name, pack note, size chips `100 g / 250 g / 500 g / 1 kg`, price for the selected size, Add
- Default size: 100 g
- Pack note: product `short_description`  
  Examples: `Single pack`, `Packed separately: 2 packs, 50 g each`
- Adding the same product + size increases quantity
- After add, button can read `Added ✓`
- Product photos come from `photo_url`

Query params: `/shop?type=combo` and optional product hash/id.

Placeholder larger-pack prices from the seed catalog are shown as returned by the API until real prices are updated later.

### 4.4 Cart

- Line: photo, name, size, unit price, quantity stepper, line total
- Empty state: “Your cart is empty.”
- Link: Add more items
- Summary: Subtotal, Delivery Free, Total, Place order
- Header cart count is the sum of quantities

If a product later becomes hidden, soft-deleted, or a price changes, checkout still sends ids/sizes/qty. The backend recalculates. The cart page should refresh current prices from `GET /api/products` when opened, and drop lines whose product is no longer public.

### 4.5 Checkout

Fields:

- Full name
- Email
- Phone number
- Delivery address
- PIN code
- Remarks (optional)

Client checks, matching the API:

- Phone: 10-digit Indian mobile, optional `+91`
- PIN: 6 digits

Summary repeats subtotal, free delivery, total, and lines such as `Almonds, 250 g × 1 — ₹300`.

Copy: “We will call or WhatsApp you to confirm before dispatch.”

On success, clear the cart and go to `/order/HB-1042`. The backend emails the admin; the customer UI does not send email.

### 4.6 Order placed

- “Order placed. Thank you!”
- `Order #HB-1042 · ₹370`
- Confirmation sentence
- Continue shopping → `/shop`

The page uses the create-order response. There is no customer order-history API in v1.

## 5. Admin app

Admin is a separate visual shell under `/admin`. Unauthenticated users only see login.

Seed login email: `tulasivyshnu@gmail.com`. Password is configured on the backend and is not stored in the frontend.

### 5.1 Routes

| Path | Screen |
|---|---|
| `/admin/login` | Admin login |
| `/admin` | Overview |
| `/admin/orders` | Orders list |
| `/admin/orders/:id` | Order detail |
| `/admin/products` | Products list |
| `/admin/products/new` | Add product |
| `/admin/products/:id` | Edit product |
| `/admin/reviews` | Reviews |

Protect all `/admin/*` except login. If `/api/admin/me` fails, redirect to login.

### 5.2 Login

Email, password, Log in. Show a simple error on failure.

### 5.3 Overview

Cards:

- New orders
- In progress
- Delivered
- Delivered sales

Recent orders table/list with View.

### 5.4 Orders

Filter chips: All, New, Confirmed, Packed, Out for delivery, Delivered, Cancelled.

Row: order number, customer, total, status, View.

### 5.5 Order detail

Customer block: name, email, phone, address, PIN, remarks.  
Items with snapshot prices and total.  
Status picker for all six statuses. Current status shows a check mark.

### 5.6 Products

Header: product count, `+ Add product`.  
Row: photo, name, `Single` or `Combo`, `₹{100g price} / 100 g`, Edit, Delete.  
Soft-deleted products do not appear.  
Delete opens confirm: “Delete {name}? This cannot be undone.” Keep it / Delete.  
The API soft-deletes; the product disappears from this list. There is no restore screen in v1.

### 5.7 Add / edit product

Fields:

- Product name
- Type: Single or Combo
- Short description  
  For combos, admin writes the packing note here, for example `Packed separately: 2 packs, 50 g each`.
- Prices for 100 g, 250 g, 500 g, 1 kg
- Show in shop
- Photo URL  
  Seed products already have a photo. To change a photo, admin pastes a public image URL. There is no file upload in v1.
- Save / Add product, Cancel

There is no combo-item checkbox list. A combo is identified by Type = Combo and its name/description.

### 5.8 Reviews

Summary: `{n} reviews · {n} shown on home`  
Filters: All, Shown, Hidden  
Each review: name, date, stars, text, Show on home / Shown on home, Delete

New customer reviews trigger a backend email to admin. The admin UI does not send that email.

## 6. Frontend data rules

- Display prices from the API. Never compute pack price on the client except to show the selected size.
- Cart line key: `productId + size`
- Persist cart as `{ productId, size, quantity }[]`
- Admin token sent as `Authorization: Bearer …`
- Handle Render free cold start with a short loading state, not a hard failure on the first request
- Show API `detail` messages on form errors
- Do not call Brevo from the browser

## 7. Responsive behaviour

Implement both redesign boards:

- Customer: home, shop, cart, checkout, order placed
- Admin: login, overview, orders, order detail, products, add/edit, reviews

Break around 768 px. Mobile admin uses the top nav from the redesign. Mobile shop stacks product cards in one column.

## 8. Project layout

```text
frontend/
  src/
    api/
    components/
    layouts/          # ShopLayout, AdminLayout
    pages/shop/
    pages/admin/
    cart/
    styles/
    App.tsx
  public/
  index.html
  vite.config.ts
```

## 9. Frontend delivery order

Start only after backend public + admin APIs from the backend design are usable.

1. Vite app, tokens, fonts, shop and admin layouts
2. Home, shop, cart using live catalog APIs
3. Checkout and order-placed flow
4. Reviews submit + approved list
5. Admin login and route guard
6. Admin overview, orders, products, reviews
7. Mobile pass against the redesign boards
8. Vercel deploy with `VITE_API_BASE_URL`

## 10. Out of scope

- Customer accounts
- Payment UI
- Product detail page (the redesign adds from the list)
- Order tracking for customers
- CMS for home-page marketing copy; that copy stays in the frontend for v1
- Admin UI for favourites
- Combo item picker
- Product photo file upload
- Restore screen for deleted products
- Customer email receipts

## 11. Decisions

| Topic | Decision |
|---|---|
| Favourites | Show `GET /api/favourites`; currently Almonds, Raisins, Pumpkin Seeds, Dates |
| Mobile Choose | Opens shop with that product in view |
| Shop search | Include the redesign search field |
| Combo packing note | Show `short_description` |
| Photo change | Paste a public image URL |
| Delete | Soft delete; product disappears from admin list |
| Checkout validation | India 10-digit phone and 6-digit PIN |
| Larger pack prices | Show API/seed prices, including placeholders, until updated |
| Admin login | Email `tulasivyshnu@gmail.com`; password from backend env |
