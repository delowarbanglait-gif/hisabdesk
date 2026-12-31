"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Ban,
  Clock,
  AlertTriangle,
  TrendingUp,
  Banknote,
  ReceiptText,
  UserPlus,
  RefreshCw,
  Download,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { formatNumber, formatTaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import type {
  Language,
  PlatformInvoice,
  PlatformPayment,
  SaasBusinessSummary,
  SaasSubscription,
  SubscriptionPlan,
} from "@/lib/types";

interface MetricsProps {
  lang: Language;
  businesses: SaasBusinessSummary[];
  subscriptions: SaasSubscription[];
  plans: SubscriptionPlan[];
  invoices: PlatformInvoice[];
  payments: PlatformPayment[];
  onNavigate?: (tab: "businesses" | "subscriptions" | "payments" | "invoices") => void;
}

function monthlyValue(sub: SaasSubscription): number {
  if (sub.status !== "active" && sub.status !== "trialing") return 0;
  if (sub.billing_cycle === "yearly") return sub.price_amount / 12;
  return sub.price_amount;
}

export function SaasOverviewSection({
  lang,
  businesses,
  subscriptions,
  plans,
  invoices,
  payments,
  onNavigate,
}: MetricsProps) {
  const [referenceNowMs] = useState(() => Date.now());
  const stats = useMemo(() => {
    const activeBiz = businesses.filter((b) => b.account_status === "active").length;
    const suspendedBiz = businesses.filter(
      (b) => b.account_status === "suspended" || b.account_status === "blocked"
    ).length;
    const trialSubs = subscriptions.filter((s) => s.status === "trialing").length;
    const expiredSubs = subscriptions.filter(
      (s) => s.status === "expired" || s.status === "cancelled"
    ).length;
    const mrr = subscriptions.reduce((sum, s) => sum + monthlyValue(s), 0);
    const arr = mrr * 12;
    const totalRevenue = payments
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingPayments = payments
      .filter((p) => p.status === "pending")
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingCount = payments.filter((p) => p.status === "pending").length;
    const unpaidTotal = invoices
      .filter((i) => i.status === "unpaid" || i.status === "pending")
      .reduce((sum, i) => sum + i.due_amount, 0);
    const thirtyDaysAgo = referenceNowMs - 30 * 86400000;
    const newRegs = businesses.filter(
      (b) => new Date(b.signup_date).getTime() >= thirtyDaysAgo
    ).length;
    const activeSubs = subscriptions.filter((s) => s.status === "active").length;
    const renewablePool = activeSubs + expiredSubs;
    const renewalRate =
      renewablePool > 0 ? Math.round((activeSubs / renewablePool) * 100) : 100;

    return {
      totalBiz: businesses.length,
      activeBiz,
      suspendedBiz,
      trialSubs,
      expiredSubs,
      mrr,
      arr,
      totalRevenue,
      pendingPayments,
      pendingCount,
      unpaidTotal,
      newRegs,
      renewalRate,
    };
  }, [businesses, subscriptions, invoices, payments, referenceNowMs]);

  const planChart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of plans) counts.set(p.name, 0);
    for (const s of subscriptions) {
      counts.set(s.plan_name, (counts.get(s.plan_name) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [plans, subscriptions]);

  const revenueTrend = useMemo(() => {
    const months: { month: string; key: string; revenue: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({
        key,
        month: d.toLocaleDateString("en-GB", { month: "short" }),
        revenue: 0,
      });
    }
    for (const p of payments) {
      if (p.status !== "paid") continue;
      const key = p.paid_at.slice(0, 7);
      const bucket = months.find((m) => m.key === key);
      if (bucket) bucket.revenue += p.amount;
    }
    return months;
  }, [payments]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Total Businesses", "মোট ব্যবসা")}
          value={formatNumber(stats.totalBiz, lang)}
          hint={`${formatNumber(stats.activeBiz, lang)} active · ${formatNumber(stats.suspendedBiz, lang)} restricted`}
          icon={<Building2 className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Monthly Recurring (MRR)", "মাসিক রেভিনিউ (MRR)")}
          value={formatTaka(stats.mrr, lang)}
          hint={`ARR: ${formatTaka(stats.arr, lang)}`}
          tone="brand"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Total Revenue Collected", "মোট সংগৃহীত আয়")}
          value={formatTaka(stats.totalRevenue, lang)}
          hint={`Unpaid invoices: ${formatTaka(stats.unpaidTotal, lang)}`}
          tone="brand"
          icon={<Banknote className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Pending Payments", "বকেয়া পেমেন্ট")}
          value={formatTaka(stats.pendingPayments, lang)}
          hint={`${formatNumber(stats.pendingCount, lang)} awaiting verification`}
          tone={stats.pendingCount > 0 ? "warning" : "default"}
          icon={<ReceiptText className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label={t(lang, "Trial Accounts", "ট্রায়াল অ্যাকাউন্ট")}
          value={formatNumber(stats.trialSubs, lang)}
          icon={<Clock className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Expired / Cancelled", "মেয়াদোত্তীর্ণ / বাতিল")}
          value={formatNumber(stats.expiredSubs, lang)}
          tone={stats.expiredSubs > 0 ? "danger" : "default"}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "New Signups (30d)", "নতুন রেজিস্ট্রেশন (৩০ দিন)")}
          value={formatNumber(stats.newRegs, lang)}
          icon={<UserPlus className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Renewal Health", "রিনিউয়াল হার")}
          value={`${formatNumber(stats.renewalRate, lang)}%`}
          icon={<RefreshCw className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Collected Revenue (Last 6 Months)", "সংগৃহীত আয় (গত ৬ মাস)")}
            </h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("payments")}
                className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
              >
                {t(lang, "View Payments", "পেমেন্ট দেখুন")}
              </button>
            )}
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6de" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#536058" }} />
                <YAxis tick={{ fontSize: 11, fill: "#536058" }} width={56} />
                <Tooltip
                  formatter={(v) => formatTaka(Number(v ?? 0), lang)}
                  contentStyle={{ borderRadius: 12, borderColor: "#e3e6de", fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0f6a4f"
                  strokeWidth={2}
                  fill="#e9f4ef"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-5">
          <h2 className="text-sm font-bold text-[#17201c] mb-4">
            {t(lang, "Subscriptions by Plan", "প্ল্যান অনুযায়ী সাবস্ক্রিপশন")}
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planChart} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6de" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#536058" }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  tick={{ fontSize: 12, fill: "#17201c" }}
                  width={90}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: "#e3e6de", fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#0f6a4f" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Action Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Account Status Snapshot", "অ্যাকাউন্ট স্ট্যাটাস")}
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("businesses")}
                className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
              >
                {t(lang, "Manage", "ব্যবস্থাপনা")}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {stats.activeBiz} Active
            </Badge>
            <Badge tone="danger">
              <Ban className="w-3.5 h-3.5" />
              {stats.suspendedBiz} Suspended / Blocked
            </Badge>
            <Badge tone="info">
              <Clock className="w-3.5 h-3.5" />
              {stats.trialSubs} Trialing
            </Badge>
            <Badge tone="warning">
              <AlertTriangle className="w-3.5 h-3.5" />
              {stats.expiredSubs} Expired / Cancelled
            </Badge>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Recent Registrations", "সাম্প্রতিক রেজিস্ট্রেশন")}
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("businesses")}
                className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
              >
                {t(lang, "All Businesses", "সকল ব্যবসা")}
              </button>
            )}
          </div>
          <div className="divide-y divide-[#eff1ec]">
            {businesses.slice(0, 4).map((b) => (
              <div key={b.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#17201c] truncate">{b.business_name}</div>
                  <div className="text-[#76827a] truncate">{b.email}</div>
                </div>
                <Badge tone={b.account_status === "active" ? "success" : "danger"}>
                  {b.subscription?.plan_name ?? "Free"}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SaasRevenueSection({
  lang,
  subscriptions,
  invoices,
  payments,
}: Pick<MetricsProps, "lang" | "subscriptions" | "invoices" | "payments">) {
  const mrr = useMemo(
    () => subscriptions.reduce((sum, s) => sum + monthlyValue(s), 0),
    [subscriptions]
  );
  const arr = mrr * 12;
  const collected = useMemo(
    () =>
      payments
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.amount, 0),
    [payments]
  );
  const refunded = useMemo(
    () =>
      payments
        .filter((p) => p.status === "refunded")
        .reduce((sum, p) => sum + p.amount, 0),
    [payments]
  );
  const outstanding = useMemo(
    () =>
      invoices
        .filter((i) => i.status === "unpaid" || i.status === "pending")
        .reduce((sum, i) => sum + i.due_amount, 0),
    [invoices]
  );

  const byMethod = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) {
      if (p.status !== "paid") continue;
      map.set(p.method, (map.get(p.method) ?? 0) + p.amount);
    }
    return Array.from(map.entries()).map(([method, total]) => ({
      method: method.toUpperCase(),
      total,
    }));
  }, [payments]);

  const byPlan = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of subscriptions) {
      const val = monthlyValue(s);
      map.set(s.plan_name, (map.get(s.plan_name) ?? 0) + val);
    }
    return Array.from(map.entries()).map(([plan, mrrValue]) => ({
      plan,
      mrr: Math.round(mrrValue),
    }));
  }, [subscriptions]);

  const handleExportCsv = () => {
    const header = ["Date", "Business", "Invoice", "Method", "Reference", "Status", "Amount"];
    const rows = payments.map((p) => [
      p.paid_at.slice(0, 10),
      `"${(p.tenant_name ?? "").replace(/"/g, '""')}"`,
      p.invoice_no ?? "",
      p.method,
      p.reference_no,
      p.status,
      String(p.amount),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saas-revenue-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#17201c]">
            {t(lang, "Revenue & Recurring Billing Analytics", "রেভিনিউ ও সাবস্ক্রিপশন বিশ্লেষণ")}
          </h2>
          <p className="text-xs text-[#536058]">
            {t(lang, "MRR, ARR, collected revenue, refunds and outstanding balances.", "MRR, ARR, মোট আয়, রিফান্ড ও বকেয়া।")}
          </p>
        </div>
        <button type="button" onClick={handleExportCsv} className="btn-secondary">
          <Download className="w-4 h-4" />
          <span>{t(lang, "Export CSV", "CSV ডাউনলোড")}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="MRR"
          value={formatTaka(mrr, lang)}
          tone="brand"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label="ARR"
          value={formatTaka(arr, lang)}
          tone="brand"
          icon={<Banknote className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Collected Revenue", "সংগৃহীত আয়")}
          value={formatTaka(collected, lang)}
          hint={`Refunded: ${formatTaka(refunded, lang)}`}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Outstanding Invoices", "বকেয়া ইনভয়েস")}
          value={formatTaka(outstanding, lang)}
          tone={outstanding > 0 ? "danger" : "default"}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <h3 className="text-sm font-bold text-[#17201c] mb-4">
            {t(lang, "MRR by Plan", "প্ল্যান অনুযায়ী MRR")}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byPlan}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6de" />
                <XAxis dataKey="plan" tick={{ fontSize: 12, fill: "#536058" }} />
                <YAxis tick={{ fontSize: 11, fill: "#536058" }} />
                <Tooltip formatter={(v) => formatTaka(Number(v ?? 0), lang)} />
                <Bar dataKey="mrr" fill="#0f6a4f" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-bold text-[#17201c] mb-4">
            {t(lang, "Collections by Payment Method", "পেমেন্ট মেথড অনুযায়ী আয়")}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byMethod}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6de" />
                <XAxis dataKey="method" tick={{ fontSize: 12, fill: "#536058" }} />
                <YAxis tick={{ fontSize: 11, fill: "#536058" }} />
                <Tooltip formatter={(v) => formatTaka(Number(v ?? 0), lang)} />
                <Bar dataKey="total" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
