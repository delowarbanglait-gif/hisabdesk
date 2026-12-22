# HisabDesk · হিসাবডেস্ক

Lightweight, mobile-first business management and invoicing app built with **Next.js (App Router)**, **Supabase (Auth + PostgreSQL + RLS)**, **Tailwind CSS**, **Recharts**, and **PWA Support**.

## Strictly 6 Modules

1. **Dashboard** — Today's sales, revenue, expenses, net profit, low-stock & active order alerts, 7/30-day trend chart, and quick actions.
2. **Products** — Full CRUD, SKU/category/stock filters, purchase cost vs selling price margin preview, low-stock threshold alerts, and inline stock `+/-` controls.
3. **Sales** — Multi-item invoice creation, real-time total/due/profit calculations, automatic stock deduction & restore on delete, payment method tracking (`Cash`, `bKash`, `Nagad`, `Rocket`, `Bank`, `Card`), and **one-click WhatsApp invoice sharing** (English & বাংলা) + printable receipt.
4. **Expenses** — Full CRUD, category & payment tracking, daily/total expense KPIs, and top spending category summary.
5. **Orders** — Customer delivery order CRUD, COD/advance tracking, status workflow (`Pending → Confirmed → Processing → Shipped → Delivered / Cancelled`), **one-click Convert to Sale**, and WhatsApp order confirmation sharing.
6. **Reports** — Date range presets (`Today`, `7 Days`, `30 Days`, `All Time`), Profit & Loss statement, daily Revenue vs Net Profit chart, expense category pie chart, payment collections, stock valuation, top selling products, and **UTF-8 BOM CSV exports** (Bangla-safe in Excel).

## One-Time Supabase + Vercel Deployment

### 1. Set up Supabase Database
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → paste and run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).
   - Creates `profiles`, `products`, `sales`, `sale_items`, `expenses`, `orders`, and `order_items`.
   - Enables strict Row Level Security (`auth.uid() = user_id`) on every table.
   - Creates atomic RPC functions for safe stock deduction/restoration (`create_sale_atomic`, `delete_sale_atomic`, `adjust_product_stock`).
3. Copy **Project URL** and **anon public key** from **Project Settings → API**.

### 2. Deploy to Vercel
1. Import this repository into [vercel.com](https://vercel.com).
2. Add these Environment Variables:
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

Includes a Web App Manifest (`/manifest.webmanifest`), real 192px / 512px / maskable / apple-touch icons, and a service worker (`/sw.js`) with offline fallback (`/offline.html`).
