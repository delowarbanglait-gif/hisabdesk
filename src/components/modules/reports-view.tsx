"use client";

import React, { useMemo, useState } from "react";
import { Download, TrendingUp, Wallet, Banknote, Package } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useApp } from "@/components/providers/app-provider";
import { StatCard } from "@/components/ui/stat-card";
import {
  daysAgoISO,
  downloadCSV,
  formatDateDayMonth,
  formatNumber,
  formatTaka,
  monthStartISO,
  todayISO,
} from "@/lib/format";
import { EXPENSE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";
import type { ExpenseCategory, PaymentMethod } from "@/lib/types";

type Preset = "today" | "7d" | "month" | "30d" | "all";
const PIE_COLORS = ["#0f6a4f", "#d97706", "#1d4ed8", "#b42318", "#0d9488", "#64748b", "#ca8a04", "#475569"];

export function ReportsView() {
  const { lang, products, sales, expenses } = useApp();
  const [preset, setPreset] = useState<Preset>("month");

  const { filteredSales, filteredExpenses } = useMemo(() => {
    const today = todayISO();
    const minDate =
      preset === "today"
        ? today
        : preset === "7d"
          ? daysAgoISO(6)
          : preset === "month"
            ? monthStartISO()
            : preset === "30d"
              ? daysAgoISO(29)
              : "0000-01-01";

    return {
      filteredSales: sales.filter((s) => s.sale_date >= minDate),
      filteredExpenses: expenses.filter((e) => e.expense_date >= minDate),
    };
  }, [sales, expenses, preset]);

  const pnl = useMemo(() => {
    const grossSales = filteredSales.reduce((s, x) => s + x.subtotal, 0);
    const totalDiscount = filteredSales.reduce((s, x) => s + x.discount, 0);
    const totalDelivery = filteredSales.reduce((s, x) => s + x.delivery_charge, 0);
    const totalRevenue = filteredSales.reduce((s, x) => s + x.total_amount, 0);
    const cogs = filteredSales.reduce((s, x) => s + x.cost_total, 0);
    const grossProfit = filteredSales.reduce((s, x) => s + x.profit_total, 0);
    const totalExpenses = filteredExpenses.reduce((s, x) => s + x.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    const marginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      grossSales,
      totalDiscount,
      totalDelivery,
      totalRevenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      marginPct,
    };
  }, [filteredSales, filteredExpenses]);

  const dailyData = useMemo(() => {
    const map = new Map<string, { date: string; revenue: number; expense: number; profit: number }>();
    for (const s of filteredSales) {
      const prev = map.get(s.sale_date) ?? { date: s.sale_date, revenue: 0, expense: 0, profit: 0 };
      prev.revenue += s.total_amount;
      prev.profit += s.profit_total;
      map.set(s.sale_date, prev);
    }
    for (const e of filteredExpenses) {
      const prev = map.get(e.expense_date) ?? { date: e.expense_date, revenue: 0, expense: 0, profit: 0 };
      prev.expense += e.amount;
      prev.profit -= e.amount;
      map.set(e.expense_date, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((row) => ({
        ...row,
        label: formatDateDayMonth(row.date, lang),
      }));
  }, [filteredSales, filteredExpenses, lang]);

  const expenseByCat = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of filteredExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return Array.from(map.entries())
      .map(([cat, value]) => ({
        name: EXPENSE_CATEGORY_LABELS[cat][lang],
        value,
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredExpenses, lang]);

  const paymentSummary = useMemo(() => {
    const map = new Map<PaymentMethod, { method: PaymentMethod; collected: number; count: number }>();
    for (const s of filteredSales) {
      const prev = map.get(s.payment_method) ?? { method: s.payment_method, collected: 0, count: 0 };
      prev.collected += s.paid_amount;
      prev.count += 1;
      map.set(s.payment_method, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.collected - a.collected);
  }, [filteredSales]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
    for (const s of filteredSales) {
      for (const it of s.items) {
        const key = it.product_id || it.product_name;
        const prev = map.get(key) ?? { name: it.product_name, qty: 0, revenue: 0, profit: 0 };
        prev.qty += it.quantity;
        prev.revenue += it.line_total;
        prev.profit += it.line_profit;
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredSales]);

  const stockValuation = useMemo(() => {
    const costValue = products.reduce((s, p) => s + p.stock_qty * p.cost_price, 0);
    const retailValue = products.reduce((s, p) => s + p.stock_qty * p.selling_price, 0);
    return { costValue, retailValue, potentialProfit: retailValue - costValue };
  }, [products]);

  const exportSalesCSV = () => {
    downloadCSV(
      `hisabdesk-sales-${todayISO()}.csv`,
      ["Invoice", "Date", "Customer", "Phone", "Payment Method", "Status", "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Profit (BDT)"],
      filteredSales.map((s) => [
        s.invoice_no,
        s.sale_date,
        s.customer_name,
        s.customer_phone,
        s.payment_method,
        s.payment_status,
        s.total_amount,
        s.paid_amount,
        s.due_amount,
        s.profit_total,
      ])
    );
  };

  const exportExpensesCSV = () => {
    downloadCSV(
      `hisabdesk-expenses-${todayISO()}.csv`,
      ["Date", "Title", "Category", "Method", "Amount (BDT)", "Notes"],
      filteredExpenses.map((e) => [
        e.expense_date,
        e.title,
        e.category,
        e.payment_method,
        e.amount,
        e.notes,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
            {t(lang, "Monthly Profit & Loss", "মাসিক লাভ-ক্ষতি ও রিপোর্ট")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Real-time Profit & Loss, expense breakdown, top products & CSV export.",
              "তাৎক্ষণিক লাভ-ক্ষতি, খরচের খাত, সেরা পণ্য ও CSV এক্সপোর্ট।"
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportSalesCSV} className="btn-secondary !text-xs !py-2">
            <Download className="w-3.5 h-3.5" />
            {t(lang, "Sales CSV", "বিক্রয় CSV")}
          </button>
          <button type="button" onClick={exportExpensesCSV} className="btn-secondary !text-xs !py-2">
            <Download className="w-3.5 h-3.5" />
            {t(lang, "Expenses CSV", "খরচ CSV")}
          </button>
        </div>
      </div>

      {/* Date Range Presets */}
      <div className="inline-flex flex-wrap rounded-xl border border-[#e3e6de] bg-white p-1 gap-1">
        {(
          [
            { id: "today", en: "Today", bn: "আজ" },
            { id: "7d", en: "Last 7 Days", bn: "গত ৭ দিন" },
            { id: "month", en: "This Month", bn: "চলতি মাস" },
            { id: "30d", en: "Last 30 Days", bn: "গত ৩০ দিন" },
            { id: "all", en: "All Time", bn: "সব সময়" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPreset(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              preset === item.id
                ? "bg-[#0f6a4f] text-white"
                : "text-[#536058] hover:bg-[#eff1ec]"
            }`}
          >
            {lang === "bn" ? item.bn : item.en}
          </button>
        ))}
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Total Revenue", "মোট আয়")}
          value={formatTaka(pnl.totalRevenue, lang)}
          icon={<Banknote className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Gross Profit", "মোট লাভ")}
          value={formatTaka(pnl.grossProfit, lang)}
          hint={`${t(lang, "COGS:", "ক্রয় খরচ:")} ${formatTaka(pnl.cogs, lang)}`}
          tone="brand"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Expenses", "পরিচালন খরচ")}
          value={formatTaka(pnl.totalExpenses, lang)}
          tone="danger"
          icon={<Wallet className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Net Profit", "নিট লাভ")}
          value={formatTaka(pnl.netProfit, lang)}
          hint={`${t(lang, "Margin:", "মার্জিন:")} ${formatNumber(pnl.marginPct, lang, 1)}%`}
          tone={pnl.netProfit >= 0 ? "brand" : "danger"}
          icon={<TrendingUp className="w-4 h-4" />}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card p-4 sm:p-5 lg:col-span-2">
          <h2 className="text-sm font-bold text-[#17201c] mb-3">
            {t(lang, "Daily Revenue vs Net Profit", "দৈনিক আয় বনাম নিট লাভ")}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eff1ec" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#536058" }} axisLine={false} tickLine={false} />
                <YAxis
                  width={54}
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
                <Bar dataKey="revenue" name={t(lang, "Revenue", "আয়")} fill="#0f6a4f" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="profit" name={t(lang, "Net Profit", "নিট লাভ")} fill="#16a34a" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name={t(lang, "Expense", "খরচ")} fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-5 flex flex-col">
          <h2 className="text-sm font-bold text-[#17201c] mb-3">
            {t(lang, "Expenses by Category", "খাতভিত্তিক খরচ")}
          </h2>
          {expenseByCat.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#76827a]">
              {t(lang, "No expenses in this period.", "এই সময়ে কোনো খরচ নেই।")}
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCat}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {expenseByCat.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatTaka(Number(value ?? 0), lang)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                {expenseByCat.map((item, i) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate text-[#536058]">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#17201c] tabular-nums">
                      {formatTaka(item.value, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Profit & Loss Statement + Payment & Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card p-4 sm:p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-[#17201c] mb-1">
            {t(lang, "Profit & Loss Summary", "লাভ-ক্ষতির বিবরণী")}
          </h2>
          {[
            { label: t(lang, "Gross Sales", "মোট পণ্য বিক্রয়"), value: formatTaka(pnl.grossSales, lang) },
            { label: t(lang, "Discounts", "ডিসকাউন্ট"), value: `-${formatTaka(pnl.totalDiscount, lang)}` },
            { label: t(lang, "Delivery Collected", "ডেলিভারি চার্জ"), value: formatTaka(pnl.totalDelivery, lang) },
            { label: t(lang, "Cost of Goods Sold", "পণ্যের ক্রয়মূল্য"), value: `-${formatTaka(pnl.cogs, lang)}` },
            { label: t(lang, "Gross Profit", "মোট লাভ"), value: formatTaka(pnl.grossProfit, lang), bold: true },
            { label: t(lang, "Operating Expenses", "পরিচালন খরচ"), value: `-${formatTaka(pnl.totalExpenses, lang)}` },
          ].map((row) => (
            <div key={row.label} className="flex justify-between text-xs sm:text-sm py-1 border-b border-[#eff1ec] last:border-b-0">
              <span className={row.bold ? "font-bold text-[#17201c]" : "text-[#536058]"}>{row.label}</span>
              <span className={`tabular-nums ${row.bold ? "font-bold text-[#0c5540]" : "text-[#17201c] font-medium"}`}>
                {row.value}
              </span>
            </div>
          ))}
          <div className="flex justify-between pt-2 border-t border-[#cdd3c7] text-sm font-extrabold">
            <span>{t(lang, "Net Profit", "নিট লাভ")}</span>
            <span className={`tabular-nums ${pnl.netProfit >= 0 ? "text-[#0c5540]" : "text-[#b42318]"}`}>
              {formatTaka(pnl.netProfit, lang)}
            </span>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-[#17201c] mb-1">
            {t(lang, "Payment Collections", "পেমেন্ট মাধ্যম অনুযায়ী আদায়")}
          </h2>
          {paymentSummary.length === 0 ? (
            <p className="text-xs text-[#76827a] py-6 text-center">
              {t(lang, "No collections yet.", "কোনো আদায় নেই।")}
            </p>
          ) : (
            <div className="space-y-2">
              {paymentSummary.map((row) => (
                <div key={row.method} className="flex items-center justify-between text-xs sm:text-sm py-1.5 border-b border-[#eff1ec] last:border-b-0">
                  <span className="font-medium text-[#17201c]">
                    {PAYMENT_METHOD_LABELS[row.method][lang]}{" "}
                    <span className="text-xs text-[#76827a]">({formatNumber(row.count, lang)})</span>
                  </span>
                  <span className="font-bold tabular-nums text-[#0c5540]">
                    {formatTaka(row.collected, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#e3e6de] space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#17201c] mb-1">
              <Package className="w-4 h-4 text-[#0f6a4f]" />
              {t(lang, "Current Stock Valuation", "বর্তমান স্টকের মূল্য")}
            </div>
            <div className="flex justify-between text-[#536058]">
              <span>{t(lang, "Cost Value", "ক্রয়মূল্য")}</span>
              <span className="tabular-nums font-semibold text-[#17201c]">{formatTaka(stockValuation.costValue, lang)}</span>
            </div>
            <div className="flex justify-between text-[#536058]">
              <span>{t(lang, "Retail Value", "বিক্রয়মূল্য")}</span>
              <span className="tabular-nums font-semibold text-[#17201c]">{formatTaka(stockValuation.retailValue, lang)}</span>
            </div>
            <div className="flex justify-between text-[#0c5540] font-bold">
              <span>{t(lang, "Potential Profit", "সম্ভাব্য লাভ")}</span>
              <span className="tabular-nums">{formatTaka(stockValuation.potentialProfit, lang)}</span>
            </div>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-5">
          <h2 className="text-sm font-bold text-[#17201c] mb-3">
            {t(lang, "Top Selling Products", "সর্বাধিক বিক্রিত পণ্য")}
          </h2>
          {topProducts.length === 0 ? (
            <p className="text-xs text-[#76827a] py-6 text-center">
              {t(lang, "No sales in this period.", "এই সময়ে কোনো বিক্রয় নেই।")}
            </p>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-[#eff1ec] last:border-b-0">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#17201c] truncate">{item.name}</div>
                    <div className="text-[#76827a] tabular-nums">
                      {formatNumber(item.qty, lang)} {t(lang, "sold", "টি বিক্রি")}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-bold text-[#17201c]">{formatTaka(item.revenue, lang)}</div>
                    <div className="text-[#0c5540] font-semibold">+{formatTaka(item.profit, lang)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
