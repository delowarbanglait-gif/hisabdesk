"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Users,
  History,
  Palette,
  Search,
  Eye,
  ArrowLeft,
  RotateCcw,
  Upload,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import {
  fetchActivityLogs,
  fetchAdminUserRecords,
  fetchAdminUsers,
  saveAppSettings,
  uploadCustomFont,
} from "@/lib/data/admin-store";
import {
  BUILTIN_FONTS,
  DEFAULT_APP_SETTINGS,
  THEME_PRESETS,
  applyThemeToDocument,
} from "@/lib/theme";
import { formatDateShort, formatNumber, formatTaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import type {
  ActivityAction,
  ActivityLog,
  AdminUserRecords,
  AdminUserSummary,
  CustomFontEntry,
} from "@/lib/types";

type AdminTab = "users" | "logs" | "theme";
type RecordTab = "sales" | "products" | "expenses" | "orders";

const ACTION_TONES: Record<ActivityAction, "info" | "success" | "warning" | "danger"> = {
  login: "info",
  create: "success",
  update: "warning",
  delete: "danger",
};

const TABLE_OPTIONS = [
  "all",
  "auth.sessions",
  "profiles",
  "products",
  "sales",
  "sale_items",
  "expenses",
  "orders",
  "order_items",
  "app_settings",
];

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SuperAdminView() {
  const { lang, mode, isSuperAdmin, appSettings, setAppSettings, notify } = useApp();
  const [tab, setTab] = useState<AdminTab>("users");

  // Users tab state
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<AdminUserSummary | null>(null);
  const [records, setRecords] = useState<AdminUserRecords | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordTab, setRecordTab] = useState<RecordTab>("sales");
  const [recFrom, setRecFrom] = useState("");
  const [recTo, setRecTo] = useState("");

  // Logs tab state
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logAction, setLogAction] = useState<ActivityAction | "all">("all");
  const [logTable, setLogTable] = useState("all");
  const [logEmail, setLogEmail] = useState("");
  const [logFrom, setLogFrom] = useState("");
  const [logTo, setLogTo] = useState("");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Theme & Fonts state
  const [draftColor, setDraftColor] = useState(appSettings.theme_color);
  const [draftFontFamily, setDraftFontFamily] = useState(appSettings.font_family);
  const [draftFontUrl, setDraftFontUrl] = useState(appSettings.font_url);
  const [customFonts, setCustomFonts] = useState<CustomFontEntry[]>(
    appSettings.available_fonts
  );
  const [newFontName, setNewFontName] = useState("");
  const [uploadingFont, setUploadingFont] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);

  const canAccess = mode === "preview" || isSuperAdmin;

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const list = await fetchAdminUsers();
      setUsers(list);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setUsersLoading(false);
    }
  }, [notify]);

  const loadRecords = useCallback(
    async (userId: string, from: string, to: string) => {
      setRecordsLoading(true);
      try {
        const data = await fetchAdminUserRecords(userId, from, to);
        setRecords(data);
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "Failed to load user records");
      } finally {
        setRecordsLoading(false);
      }
    },
    [notify]
  );

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const list = await fetchActivityLogs({
        action: logAction,
        table: logTable,
        email: logEmail,
        fromDate: logFrom,
        toDate: logTo,
      });
      setLogs(list);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load logs");
    } finally {
      setLogsLoading(false);
    }
  }, [logAction, logTable, logEmail, logFrom, logTo, notify]);

  useEffect(() => {
    if (!canAccess) return;
    queueMicrotask(() => {
      if (tab === "users") void loadUsers();
      if (tab === "logs") void loadLogs();
    });
  }, [canAccess, tab, loadUsers, loadLogs]);

  useEffect(() => {
    queueMicrotask(() => {
      setDraftColor(appSettings.theme_color);
      setDraftFontFamily(appSettings.font_family);
      setDraftFontUrl(appSettings.font_url);
      setCustomFonts(appSettings.available_fonts);
    });
  }, [appSettings]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.business_name.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const openUserRecords = (user: AdminUserSummary) => {
    setSelectedUser(user);
    setRecordTab("sales");
    void loadRecords(user.id, recFrom, recTo);
  };

  const handlePreviewDraft = () => {
    applyThemeToDocument({
      theme_color: draftColor,
      font_family: draftFontFamily,
      font_url: draftFontUrl,
      available_fonts: customFonts,
    });
  };

  const handleSaveTheme = async () => {
    setSavingTheme(true);
    try {
      const saved = await saveAppSettings({
        theme_color: draftColor,
        font_family: draftFontFamily,
        font_url: draftFontUrl,
        available_fonts: customFonts,
      });
      setAppSettings(saved);
      applyThemeToDocument(saved);
      notify(
        "success",
        t(lang, "Theme & font saved for all users.", "সকল ব্যবহারকারীর জন্য থিম ও ফন্ট সেভ হয়েছে।")
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save theme");
    } finally {
      setSavingTheme(false);
    }
  };

  const handleResetTheme = async () => {
    setSavingTheme(true);
    try {
      const saved = await saveAppSettings({
        ...DEFAULT_APP_SETTINGS,
        available_fonts: customFonts,
      });
      setAppSettings(saved);
      setDraftColor(saved.theme_color);
      setDraftFontFamily(saved.font_family);
      setDraftFontUrl("");
      applyThemeToDocument(saved);
      notify("success", t(lang, "Theme reset to default.", "ডিফল্ট থিম ফিরিয়ে আনা হয়েছে।"));
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to reset");
    } finally {
      setSavingTheme(false);
    }
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fallbackName = file.name.replace(/\.woff2$/i, "").replace(/[-_]+/g, " ");
    const name = newFontName.trim() || fallbackName;
    setUploadingFont(true);
    try {
      const entry = await uploadCustomFont(file, name);
      const nextFonts = [...customFonts.filter((f) => f.name !== entry.name), entry];
      setCustomFonts(nextFonts);
      setDraftFontFamily(entry.name);
      setDraftFontUrl(entry.url);
      setNewFontName("");
      applyThemeToDocument({
        theme_color: draftColor,
        font_family: entry.name,
        font_url: entry.url,
        available_fonts: nextFonts,
      });
      notify(
        "success",
        t(lang, `Font "${entry.name}" uploaded. Click Save to apply.`, `ফন্ট "${entry.name}" আপলোড হয়েছে।`)
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Font upload failed");
    } finally {
      setUploadingFont(false);
    }
  };

  if (!canAccess) {
    return (
      <div className="surface-card p-8 max-w-lg mx-auto text-center space-y-3 mt-10">
        <div className="w-12 h-12 rounded-2xl bg-[#fdecea] text-[#b42318] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-extrabold text-[#17201c]">
          {t(lang, "Access Restricted", "প্রবেশাধিকার সংরক্ষিত")}
        </h1>
        <p className="text-sm text-[#536058]">
          {t(
            lang,
            "Only the authorized Super Admin account can view this console.",
            "শুধুমাত্র অনুমোদিত সুপার অ্যাডমিন অ্যাকাউন্ট এই প্যানেলটি দেখতে পারবেন।"
          )}
        </p>
        <div className="pt-2">
          <Link href="/" className="btn-primary">
            <ArrowLeft className="w-4 h-4" />
            {t(lang, "Back to Dashboard", "ড্যাশবোর্ডে ফিরুন")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--brand)]" />
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
              {t(lang, "Super Admin Console", "সুপার অ্যাডমিন প্যানেল")}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Read-only account oversight, immutable activity logs & global theme/font management.",
              "সকল অ্যাকাউন্টের তথ্য, অ্যাক্টিভিটি লগ এবং গ্লোবাল থিম ও ফন্ট ব্যবস্থাপনা।"
            )}
          </p>
        </div>
        {mode === "preview" && (
          <Badge tone="warning">
            {t(lang, "Preview Simulation", "প্রিভিউ সিমুলেশন")}
          </Badge>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-[#e3e6de] bg-white p-1 gap-1">
        {(
          [
            { id: "users", label: t(lang, "Users & Records", "ব্যবহারকারী ও রেকর্ড"), icon: Users },
            { id: "logs", label: t(lang, "Activity Logs", "অ্যাক্টিভিটি লগ"), icon: History },
            { id: "theme", label: t(lang, "Theme & Fonts", "থিম ও ফন্ট"), icon: Palette },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            id={`admin-tab-${id}`}
            onClick={() => {
              setTab(id);
              setSelectedUser(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
              tab === id
                ? "bg-[var(--brand)] text-white"
                : "text-[#536058] hover:bg-[#eff1ec]"
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: USERS & READ-ONLY RECORDS */}
      {tab === "users" && !selectedUser && (
        <div className="space-y-4">
          <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t(lang, "Search email, shop name or phone...", "ইমেইল, দোকানের নাম বা ফোন খুঁজুন...")}
                className="field-input !pl-9"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="btn-secondary shrink-0"
            >
              {t(lang, "Refresh", "রিফ্রেশ")}
            </button>
          </div>

          <div className="surface-card overflow-hidden">
            {usersLoading ? (
              <div className="p-8 text-center text-sm text-[#76827a]">
                {t(lang, "Loading accounts...", "অ্যাকাউন্ট লোড হচ্ছে...")}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#76827a]">
                {t(lang, "No users found.", "কোনো ব্যবহারকারী পাওয়া যায়নি।")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                      <th className="px-4 py-3">{t(lang, "Account / Shop", "অ্যাকাউন্ট / দোকান")}</th>
                      <th className="px-4 py-3">{t(lang, "Email", "ইমেইল")}</th>
                      <th className="px-4 py-3">{t(lang, "Signup Date", "রেজিস্ট্রেশন")}</th>
                      <th className="px-4 py-3">{t(lang, "Last Login", "সর্বশেষ লগইন")}</th>
                      <th className="px-4 py-3 text-right">{t(lang, "Records", "রেকর্ড")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eff1ec]">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#f9faf8]">
                        <td className="px-4 py-3">
                          <div className="font-bold text-[#17201c]">{u.business_name}</div>
                          <div className="text-xs text-[#76827a]">{u.phone || u.owner_name || "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-[#17201c]">{u.email}</td>
                        <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                          {formatDateTime(u.signup_date)}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                          {formatDateTime(u.last_login)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openUserRecords(u)}
                            className="btn-secondary !py-1.5 !px-3 !text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t(lang, "View", "দেখুন")}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SELECTED USER READ-ONLY RECORDS */}
      {tab === "users" && selectedUser && (
        <div className="space-y-4">
          <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="btn-secondary !p-2"
                aria-label="Back to users"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-extrabold text-base text-[#17201c] truncate">
                    {selectedUser.business_name}
                  </h2>
                  <Badge tone="neutral">{t(lang, "Read-Only", "শুধুমাত্র দেখার জন্য")}</Badge>
                </div>
                <p className="text-xs text-[#536058] truncate">{selectedUser.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={recFrom}
                onChange={(e) => setRecFrom(e.target.value)}
                className="field-input sm:!w-40 !py-1.5"
                aria-label="From date"
              />
              <input
                type="date"
                value={recTo}
                onChange={(e) => setRecTo(e.target.value)}
                className="field-input sm:!w-40 !py-1.5"
                aria-label="To date"
              />
              <button
                type="button"
                onClick={() => void loadRecords(selectedUser.id, recFrom, recTo)}
                className="btn-primary !py-2 !px-3.5 !text-xs"
              >
                {t(lang, "Apply Filter", "ফিল্টার")}
              </button>
            </div>
          </div>

          {recordsLoading || !records ? (
            <div className="surface-card p-8 text-center text-sm text-[#76827a]">
              {t(lang, "Loading user records...", "রেকর্ড লোড হচ্ছে...")}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <StatCard
                  label={t(lang, "Products", "পণ্য")}
                  value={formatNumber(records.products.length, lang)}
                  icon={<Users className="w-4 h-4" />}
                />
                <StatCard
                  label={t(lang, "Sales Total", "মোট বিক্রয়")}
                  value={formatTaka(
                    records.sales.reduce((s, x) => s + x.total_amount, 0),
                    lang
                  )}
                  hint={`${formatNumber(records.sales.length, lang)} invoices`}
                  tone="brand"
                  icon={<Eye className="w-4 h-4" />}
                />
                <StatCard
                  label={t(lang, "Expenses Total", "মোট খরচ")}
                  value={formatTaka(
                    records.expenses.reduce((s, x) => s + x.amount, 0),
                    lang
                  )}
                  tone="danger"
                  icon={<Eye className="w-4 h-4" />}
                />
                <StatCard
                  label={t(lang, "Orders", "অর্ডার")}
                  value={formatNumber(records.orders.length, lang)}
                  icon={<Eye className="w-4 h-4" />}
                />
              </div>

              <div className="inline-flex flex-wrap rounded-xl border border-[#e3e6de] bg-white p-1 gap-1">
                {(["sales", "products", "expenses", "orders"] as const).map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => setRecordTab(rt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      recordTab === rt
                        ? "bg-[var(--brand)] text-white"
                        : "text-[#536058] hover:bg-[#eff1ec]"
                    }`}
                  >
                    {rt} ({records[rt].length})
                  </button>
                ))}
              </div>

              <div className="surface-card overflow-x-auto">
                {recordTab === "sales" && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                        <th className="px-4 py-3">Invoice</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eff1ec]">
                      {records.sales.map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-2.5 font-semibold tabular-nums">{s.invoice_no}</td>
                          <td className="px-4 py-2.5">{s.customer_name}</td>
                          <td className="px-4 py-2.5 text-xs text-[#536058]">{formatDateShort(s.sale_date, lang)}</td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatTaka(s.total_amount, lang)}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[var(--brand-text)]">{formatTaka(s.profit_total, lang)}</td>
                        </tr>
                      ))}
                      {records.sales.length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-[#76827a]">No sales records.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
                {recordTab === "products" && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3 text-right">Cost</th>
                        <th className="px-4 py-3 text-right">Price</th>
                        <th className="px-4 py-3 text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eff1ec]">
                      {records.products.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-2.5 font-semibold">{p.name}</td>
                          <td className="px-4 py-2.5 text-[#536058]">{p.category}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatTaka(p.cost_price, lang)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-bold">{formatTaka(p.selling_price, lang)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(p.stock_qty, lang)} {p.unit}</td>
                        </tr>
                      ))}
                      {records.products.length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-[#76827a]">No product records.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
                {recordTab === "expenses" && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eff1ec]">
                      {records.expenses.map((e) => (
                        <tr key={e.id}>
                          <td className="px-4 py-2.5 font-semibold">{e.title}</td>
                          <td className="px-4 py-2.5 capitalize text-[#536058]">{e.category}</td>
                          <td className="px-4 py-2.5 text-xs text-[#536058]">{formatDateShort(e.expense_date, lang)}</td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#b42318]">{formatTaka(e.amount, lang)}</td>
                        </tr>
                      ))}
                      {records.expenses.length === 0 && (
                        <tr><td colSpan={4} className="px-4 py-6 text-center text-xs text-[#76827a]">No expense records.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
                {recordTab === "orders" && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                        <th className="px-4 py-3">Order No</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eff1ec]">
                      {records.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-2.5 font-semibold tabular-nums">{o.order_no}</td>
                          <td className="px-4 py-2.5">{o.customer_name}</td>
                          <td className="px-4 py-2.5 capitalize text-xs">{o.status}</td>
                          <td className="px-4 py-2.5 text-xs text-[#536058]">{formatDateShort(o.order_date, lang)}</td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatTaka(o.total_amount, lang)}</td>
                        </tr>
                      ))}
                      {records.orders.length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-[#76827a]">No order records.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: IMMUTABLE ACTIVITY LOGS */}
      {tab === "logs" && (
        <div className="space-y-4">
          <div className="surface-card p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            <input
              type="search"
              value={logEmail}
              onChange={(e) => setLogEmail(e.target.value)}
              placeholder={t(lang, "Filter by email...", "ইমেইল...")}
              className="field-input lg:col-span-2"
            />
            <select
              value={logAction}
              onChange={(e) => setLogAction(e.target.value as ActivityAction | "all")}
              className="field-input"
            >
              <option value="all">{t(lang, "All Actions", "সকল অ্যাকশন")}</option>
              <option value="login">login</option>
              <option value="create">create</option>
              <option value="update">update</option>
              <option value="delete">delete</option>
            </select>
            <select
              value={logTable}
              onChange={(e) => setLogTable(e.target.value)}
              className="field-input"
            >
              {TABLE_OPTIONS.map((tbl) => (
                <option key={tbl} value={tbl}>
                  {tbl === "all" ? t(lang, "All Tables", "সকল টেবিল") : tbl}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={logFrom}
              onChange={(e) => setLogFrom(e.target.value)}
              className="field-input"
              aria-label="Log start date"
            />
            <input
              type="date"
              value={logTo}
              onChange={(e) => setLogTo(e.target.value)}
              className="field-input"
              aria-label="Log end date"
            />
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="btn-primary"
            >
              {t(lang, "Filter", "ফিল্টার")}
            </button>
          </div>

          <div className="surface-card overflow-hidden">
            {logsLoading ? (
              <div className="p-8 text-center text-sm text-[#76827a]">
                {t(lang, "Loading logs...", "লগ লোড হচ্ছে...")}
              </div>
            ) : logs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#76827a]">
                {t(lang, "No activity logs match your filter.", "কোনো লগ পাওয়া যায়নি।")}
              </div>
            ) : (
              <div className="divide-y divide-[#eff1ec]">
                {logs.map((log) => {
                  const expanded = expandedLogId === log.id;
                  return (
                    <div key={log.id} className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(expanded ? null : log.id)}
                        className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <Badge tone={ACTION_TONES[log.action]}>
                            {log.action.toUpperCase()}
                          </Badge>
                          <span className="text-xs font-mono font-semibold text-[#17201c]">
                            {log.table_name}
                          </span>
                          <span className="text-xs text-[#536058] truncate">
                            {log.actor_email || "system"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs text-[#76827a] tabular-nums">
                          <span>{formatDateTime(log.created_at)}</span>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </button>

                      {expanded && (
                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-[#fdecea]/50 border border-[#f5c2bd] p-3 overflow-x-auto">
                            <div className="font-bold text-[#b42318] mb-1">Old Values</div>
                            <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-[#17201c]">
                              {log.old_values ? JSON.stringify(log.old_values, null, 2) : "—"}
                            </pre>
                          </div>
                          <div className="rounded-xl bg-[#e9f4ef]/70 border border-[#cde5db] p-3 overflow-x-auto">
                            <div className="font-bold text-[#0c5540] mb-1">New Values</div>
                            <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-[#17201c]">
                              {log.new_values ? JSON.stringify(log.new_values, null, 2) : "—"}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: THEME & FONTS */}
      {tab === "theme" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="surface-card p-5 space-y-5 lg:col-span-2">
            {/* Theme Color */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#17201c]">
                {t(lang, "Global Theme Color", "গ্লোবাল থিম কালার")}
              </h2>
              <div className="flex flex-wrap gap-2">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setDraftColor(preset.hex)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-all ${
                      draftColor.toLowerCase() === preset.hex.toLowerCase()
                        ? "border-[#17201c] bg-[#f6f7f4] ring-2 ring-[#17201c]/15"
                        : "border-[#e3e6de] hover:border-[#cdd3c7]"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="color"
                  value={draftColor}
                  onChange={(e) => setDraftColor(e.target.value)}
                  className="w-12 h-11 rounded-lg border border-[#e3e6de] cursor-pointer p-1 bg-white"
                  aria-label="Custom theme color picker"
                />
                <input
                  type="text"
                  value={draftColor}
                  onChange={(e) => setDraftColor(e.target.value)}
                  className="field-input max-w-[160px] font-mono uppercase"
                  placeholder="#0F6A4F"
                />
              </div>
            </div>

            <div className="border-t border-[#e3e6de] pt-5 space-y-3">
              <h2 className="text-sm font-bold text-[#17201c]">
                {t(lang, "App Font Family", "অ্যাপ ফন্ট নির্বাচন")}
              </h2>
              <select
                value={draftFontFamily}
                onChange={(e) => {
                  const chosen = e.target.value;
                  setDraftFontFamily(chosen);
                  const custom = customFonts.find((f) => f.name === chosen);
                  setDraftFontUrl(custom ? custom.url : "");
                }}
                className="field-input max-w-md"
              >
                {BUILTIN_FONTS.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.label}
                  </option>
                ))}
                {customFonts.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name} (Custom .woff2)
                  </option>
                ))}
              </select>

              <div className="rounded-xl border border-dashed border-[#cdd3c7] bg-[#f9faf8] p-4 space-y-3">
                <div className="text-xs font-bold text-[#17201c]">
                  {t(lang, "Upload Custom Font (.woff2, max 5MB)", "কাস্টম ফন্ট আপলোড (.woff2)")}
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newFontName}
                    onChange={(e) => setNewFontName(e.target.value)}
                    placeholder={t(lang, "Font display name (e.g. Hind Siliguri)", "ফন্টের নাম...")}
                    className="field-input flex-1"
                  />
                  <label className="btn-secondary shrink-0 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{uploadingFont ? "..." : t(lang, "Upload .woff2", "আপলোড .woff2")}</span>
                    <input
                      type="file"
                      accept=".woff2,font/woff2"
                      onChange={(e) => void handleFontUpload(e)}
                      className="sr-only"
                      disabled={uploadingFont}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handlePreviewDraft}
                className="btn-secondary"
              >
                <Eye className="w-4 h-4" />
                {t(lang, "Preview Live", "লাইভ প্রিভিউ")}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveTheme()}
                disabled={savingTheme}
                className="btn-primary"
              >
                <Check className="w-4 h-4" />
                {savingTheme ? "..." : t(lang, "Save for All Users", "সবার জন্য সেভ করুন")}
              </button>
              <button
                type="button"
                onClick={() => void handleResetTheme()}
                disabled={savingTheme}
                className="btn-secondary"
              >
                <RotateCcw className="w-4 h-4" />
                {t(lang, "Reset Default", "ডিফল্ট রিসেট")}
              </button>
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="surface-card p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Live Typography Preview", "ফন্ট ও কালার প্রিভিউ")}
            </h3>
            <div
              className="rounded-xl border border-[#e3e6de] p-4 space-y-3 bg-[#f9faf8]"
              style={{
                fontFamily:
                  draftFontFamily === "Anek Bangla"
                    ? "var(--font-anek-bangla), sans-serif"
                    : draftFontFamily === "Noto Sans Bengali"
                      ? "var(--font-noto-bengali), sans-serif"
                      : draftFontFamily === "Plus Jakarta Sans"
                        ? "var(--font-plus-jakarta), sans-serif"
                        : `"${draftFontFamily}", var(--font-anek-bangla), sans-serif`,
              }}
            >
              <div className="text-xs font-semibold" style={{ color: draftColor }}>
                HisabDesk · হিসাবডেস্ক
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-[#17201c]">
                ৳ 1,25,450.00
              </div>
              <div className="text-sm text-[#536058] leading-relaxed">
                আজকের বিক্রয়: ৳৫,১৯৫ · মোট লাভ: ৳১,৩৬০। Quick English & Bangla numerals 0123456789 · ০১২৩৪৫৬৭৮৯।
              </div>
              <button
                type="button"
                className="rounded-lg px-4 py-2 text-sm font-semibold text-white w-full"
                style={{ backgroundColor: draftColor }}
              >
                {t(lang, "Sample Primary Action", "নমুনা বাটন")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
