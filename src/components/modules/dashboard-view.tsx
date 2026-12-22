"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Wallet,
  Banknote,
  ShoppingBag,
  AlertTriangle,
  Plus,
  ArrowRight,
  MessageCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useApp } from "@/components/providers/app-provider";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { InvoiceModal } from "@/components/invoices/invoice-modal";
import {
  daysAgoISO,
  formatDateDayMonth,
  formatDateShort,
  formatNumber,
  formatTaka,
  todayISO,
} from "@/lib/format";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, t } from "@/lib/i18n";
import type { Order, Sale } from "@/lib/types";

export function DashboardView() {
  const { lang, products, sales, expenses, orders } = useApp();
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [invoiceSale, setInvoiceSale] = useState<Sale | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const today = todayISO();

  const metrics = useMemo(() => {
    const todaySalesTotal = sales
      .filter((s) => s.sale_date === today)
      .reduce((sum, s) => sum + s.total_amount, 0);
    const todaySalesCount = sales.filter((s) => s.sale_date === today).length;

    const totalRevenue = sales.reduce((sum, s) => sum + s.total_amount, 0);
    const totalGrossProfit = sales.reduce((sum, s) => sum + s.profit_total, 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = totalGrossProfit - totalExpenses;
    const totalDue = sales.reduce((sum, s) => sum + s.due_amount, 0);

    const lowStockProducts = products.filter(
      (p) => p.stock_qty <= p.low_stock_threshold
    );
    const pendingOrders = orders.filter(
      (o) => o.status === "pending" || o.status === "confirmed" || o.status === "processing"
    );

    return {
      todaySalesTotal,
      todaySalesCount,
      totalRevenue,
      totalGrossProfit,
      totalExpenses,
      netProfit,
      totalDue,
      lowStockProducts,
      pendingOrders,
    };
  }, [products, sales, expenses, orders, today]);

  const chartData = useMemo(() => {
    const rows: {
      date: string;
      label: string;
      sales: number;
      expenses: number;
      profit: number;
    }[] = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = daysAgoISO(i);
      const daySales = sales.filter((s) => s.sale_date === d);
      const dayExpenses = expenses.filter((e) => e.expense_date === d);
      const salesSum = daySales.reduce((acc, s) => acc + s.total_amount, 0);
      const grossProfit = daySales.reduce((acc, s) => acc + s.profit_total, 0);
      const expSum = dayExpenses.reduce((acc, e) => acc + e.amount, 0);
      rows.push({
        date: d,
        label: formatDateDayMonth(d, lang),
        sales: Math.round(salesSum),
        expenses: Math.round(expSum),
        profit: Math.round(grossProfit - expSum),
      });
    }
    return rows;
  }, [rangeDays, sales, expenses, lang]);

  const recentSales = sales.slice(0, 5);
  const recentOrders = orders.slice(0, 5);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
            {t(lang, "Dashboard", "ড্যাশবোর্ড")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Real-time overview of sales, expenses, profit, stock & orders.",
              "বিক্রয়, খরচ, লাভ, স্টক ও অর্ডারের তাৎক্ষণিক হিসাব।"
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/sales?new=1" className="btn-primary !py-2 !px-3.5 !text-xs sm:!text-sm">
            <Plus className="w-4 h-4" />
            <span>{t(lang, "New Sale", "নতুন বিক্রয়")}</span>
          </Link>
          <Link href="/expenses?new=1" className="btn-secondary !py-2 !px-3 !text-xs sm:!text-sm">
            <Plus className="w-4 h-4" />
            <span>{t(lang, "Expense", "খরচ")}</span>
          </Link>
          <Link href="/orders?new=1" className="btn-secondary !py-2 !px-3 !text-xs sm:!text-sm">
            <Plus className="w-4 h-4" />
            <span>{t(lang, "Order", "অর্ডার")}</span>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Today's Sales", "আজকের বিক্রয়")}
          value={formatTaka(metrics.todaySalesTotal, lang)}
          hint={`${formatNumber(metrics.todaySalesCount, lang)} ${t(lang, "invoices today", "টি ইনভয়েস আজ")}`}
          icon={<Banknote className="w-4 h-4" />}
          tone="brand"
        />
        <StatCard
          label={t(lang, "Total Revenue", "মোট আয়")}
          value={formatTaka(metrics.totalRevenue, lang)}
          hint={
            metrics.totalDue > 0
              ? `${t(lang, "Due:", "বাকি:")} ${formatTaka(metrics.totalDue, lang)}`
              : t(lang, "All invoices collected", "সকল বিল আদায় হয়েছে")
          }
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Total Expenses", "মোট খরচ")}
          value={formatTaka(metrics.totalExpenses, lang)}
          hint={`${formatNumber(expenses.length, lang)} ${t(lang, "entries recorded", "টি খরচের হিসাব")}`}
          icon={<Wallet className="w-4 h-4" />}
          tone="danger"
        />
        <StatCard
          label={t(lang, "Net Profit", "নিট লাভ")}
          value={formatTaka(metrics.netProfit, lang)}
          hint={`${t(lang, "Gross:", "মোট লাভ:")} ${formatTaka(metrics.totalGrossProfit, lang)}`}
          icon={<TrendingUp className="w-4 h-4" />}
          tone={metrics.netProfit >= 0 ? "brand" : "danger"}
        />
      </div>

      {/* Alert Strip (Low stock + Active Orders) */}
      {(metrics.lowStockProducts.length > 0 || metrics.pendingOrders.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {metrics.lowStockProducts.length > 0 && (
            <Link
              href="/products?filter=low"
              className="surface-card px-4 py-3 flex items-center justify-between gap-3 hover:border-[#e6be7a] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#fdf3e3] text-[#9a5b06] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#17201c]">
                    {formatNumber(metrics.lowStockProducts.length, lang)}{" "}
                    {t(lang, "Low Stock Alert", "টি পণ্যের স্টক কম")}
                  </div>
                  <div className="text-xs text-[#536058] truncate">
                    {metrics.lowStockProducts
                      .slice(0, 2)
                      .map((p) => p.name)
                      .join(", ")}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#76827a] shrink-0" />
            </Link>
          )}
          {metrics.pendingOrders.length > 0 && (
            <Link
              href="/orders"
              className="surface-card px-4 py-3 flex items-center justify-between gap-3 hover:border-[#b7dfd0] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#e9f4ef] text-[#0f6a4f] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#17201c]">
                    {formatNumber(metrics.pendingOrders.length, lang)}{" "}
                    {t(lang, "Active Orders", "টি চলমান অর্ডার")}
                  </div>
                  <div className="text-xs text-[#536058] truncate">
                    {t(lang, "Ready to process & deliver", "প্রক্রিয়া ও ডেলিভারির জন্য প্রস্তুত")}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#76827a] shrink-0" />
            </Link>
          )}
        </div>
      )}

      {/* Sales vs Expenses Chart */}
      <div className="surface-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#17201c]">
              {t(lang, "Sales vs Expenses Trend", "বিক্রয় বনাম খরচের চিত্র")}
            </h2>
            <p className="text-xs text-[#536058]">
              {t(lang, "Daily comparison in Bangladeshi Taka (৳)", "দৈনিক হিসাব (বাংলাদেশি টাকা ৳)")}
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#e3e6de] p-0.5 bg-[#f6f7f4]">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  rangeDays === days
                    ? "bg-white text-[#0f6a4f] shadow-xs"
                    : "text-[#536058]"
                }`}
              >
                {days === 7
                  ? t(lang, "7 Days", "৭ দিন")
                  : t(lang, "30 Days", "৩০ দিন")}
              </button>
            ))}
          </div>
        </div>

        <div className="h-60 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eff1ec" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#536058" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={52}
                tick={{ fontSize: 11, fill: "#536058" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => {
                  const sign = v < 0 ? "-" : "";
                  const abs = Math.abs(v);
                  return `${sign}৳${abs >= 1000 ? `${(abs / 1000).toFixed(0)}k` : abs}`;
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#e3e6de",
                  borderRadius: "10px",
                  fontSize: "12px",
                }}
                formatter={(value) => formatTaka(Number(value ?? 0), lang)}
              />
              <Bar
                dataKey="sales"
                name={t(lang, "Sales", "বিক্রয়")}
                fill="#0f6a4f"
                radius={[5, 5, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="expenses"
                name={t(lang, "Expenses", "খরচ")}
                fill="#d97706"
                radius={[5, 5, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Sales & Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#e3e6de] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Recent Sales", "সাম্প্রতিক বিক্রয়")}
            </h2>
            <Link
              href="/sales"
              className="text-xs font-semibold text-[#0f6a4f] hover:underline flex items-center gap-1"
            >
              {t(lang, "View all", "সব দেখুন")} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentSales.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#76827a]">
              {t(lang, "No sales recorded yet.", "এখনও কোনো বিক্রয় নেই।")}
            </div>
          ) : (
            <div className="divide-y divide-[#eff1ec]">
              {recentSales.map((s) => (
                <div
                  key={s.id}
                  className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#f9faf8] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#17201c] truncate">
                        {s.customer_name}
                      </span>
                      <Badge
                        tone={
                          s.payment_status === "paid"
                            ? "success"
                            : s.payment_status === "partial"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[s.payment_status][lang]}
                      </Badge>
                    </div>
                    <div className="text-xs text-[#76827a] mt-0.5 tabular-nums">
                      {s.invoice_no} · {formatDateShort(s.sale_date, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#17201c] tabular-nums">
                        {formatTaka(s.total_amount, lang)}
                      </div>
                      <div className="text-[11px] font-medium text-[#0c5540] tabular-nums">
                        +{formatTaka(s.profit_total, lang)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInvoiceSale(s)}
                      className="p-2 rounded-lg text-[#16a34a] hover:bg-[#e9f4ef] transition-colors cursor-pointer"
                      aria-label="Share invoice"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#e3e6de] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Recent Orders", "সাম্প্রতিক অর্ডার")}
            </h2>
            <Link
              href="/orders"
              className="text-xs font-semibold text-[#0f6a4f] hover:underline flex items-center gap-1"
            >
              {t(lang, "View all", "সব দেখুন")} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#76827a]">
              {t(lang, "No orders yet.", "এখনও কোনো অর্ডার নেই।")}
            </div>
          ) : (
            <div className="divide-y divide-[#eff1ec]">
              {recentOrders.map((o) => (
                <div
                  key={o.id}
                  className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#f9faf8] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#17201c] truncate">
                        {o.customer_name}
                      </span>
                      <Badge
                        tone={
                          o.status === "delivered"
                            ? "success"
                            : o.status === "cancelled"
                              ? "danger"
                              : o.status === "shipped" || o.status === "processing"
                                ? "info"
                                : "warning"
                        }
                      >
                        {ORDER_STATUS_LABELS[o.status][lang]}
                      </Badge>
                    </div>
                    <div className="text-xs text-[#76827a] mt-0.5 tabular-nums truncate">
                      {o.order_no} · {formatDateShort(o.order_date, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#17201c] tabular-nums">
                        {formatTaka(o.total_amount, lang)}
                      </div>
                      <div className="text-[11px] text-[#536058] tabular-nums">
                        {o.due_amount > 0
                          ? `COD ${formatTaka(o.due_amount, lang)}`
                          : t(lang, "Prepaid", "অগ্রিম পরিশোধিত")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(o)}
                      className="p-2 rounded-lg text-[#16a34a] hover:bg-[#e9f4ef] transition-colors cursor-pointer"
                      aria-label="Share order"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <InvoiceModal
        open={Boolean(invoiceSale || invoiceOrder)}
        onClose={() => {
          setInvoiceSale(null);
          setInvoiceOrder(null);
        }}
        sale={invoiceSale}
        order={invoiceOrder}
      />
    </div>
  );
}
