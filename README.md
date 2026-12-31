# HisabDesk · হিসাবডেস্ক

Lightweight, mobile-first business management and invoicing app built with **Next.js (App Router)**, **Supabase (Auth + PostgreSQL + RLS)**, **Tailwind CSS**, **Recharts**, and **PWA Support**.

## Strictly 6 Modules

1. **Dashboard** — Sales, Expenses & Profit overview with low-stock/order alerts, 7/30-day trend chart, and quick actions.
2. **Products** — Products & Stock management with full CRUD, SKU/category/stock filters, margin preview, low-stock alerts, and inline stock `+/-` controls.
3. **Sales** — Sales & Invoice creation with multi-item cart, real-time profit & due calculations, automatic stock deduction/restore, payment methods (`Cash`, `bKash`, `Nagad`, `Rocket`, `Bank`, `Card`), printable receipt, and **one-click WhatsApp invoice sharing** (English & বাংলা).
4. **Expenses** — Daily Expenses with full CRUD, category/payment tracking, daily/total KPIs, and top spending category summary.
5. **Orders** — Custom Gift Orders with delivery notes, COD/advance tracking, status workflow (`Pending → Confirmed → Processing → Shipped → Delivered / Cancelled`), **one-click Convert to Sale**, and WhatsApp order confirmation sharing.
6. **Reports** — Monthly Profit & Loss statement with `Today`, `Last 7 Days`, `This Month`, `Last 30 Days`, and `All Time` presets, charts, payment collections, stock valuation, top selling products, and **UTF-8 BOM CSV exports** (Bangla-safe in Excel).

## One-Time Supabase + Vercel Deployment

### 1. Set up Supabase Database
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → paste and run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).
   - Creates `profiles`, `products`, `sales`, `sale_items`, `expenses`, `orders`, and `order_items`.
   - Enables strict Row Level Security (`auth.uid() = user_id`) on every table.
   - Creates atomic RPC functions for safe stock deduction/restoration (`create_sale_atomic`, `delete_sale_atomic`, `adjust_product_stock`).
3. Copy **Project URL** and **anon public key** from **Project Settings → API**.

### 2. Deploy to Vercel
1. Import this GitHub repository into [vercel.com](https://vercel.com).
2. Add these Environment Variables (see `.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
3. Click **Deploy**.
4. In Supabase **Authentication → URL Configuration**, add your Vercel domain (`https://your-app.vercel.app`) to **Site URL** and **Redirect URLs** (`https://your-app.vercel.app/auth/callback`).

## Local Development

```bash
cp .env.example .env.local
# Add your Supabase credentials (or leave blank to explore Local Preview Mode)
npm install
npm run dev
```

## PWA Installation

- **Android (Chrome):** Menu `⋮` → *Install app* / *Add to Home screen*
- **iPhone / iPad (Safari):** Share icon → *Add to Home Screen*
- **Desktop (Chrome / Edge):** Address bar Install icon

Includes a Web App Manifest (`/manifest.webmanifest`), PNG icons (`192×192`, `512×512`, maskable, `apple-touch-icon`), and a service worker (`/sw.js`) with offline fallback (`/offline.html`).

---

Designed & Developed by **[Bangla IT](https://banglait.bd)** · Phone: [01711061202](tel:+8801711061202) · [WhatsApp](https://wa.me/8801711061202)
