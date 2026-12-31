"use client";

import React, { useEffect, useState } from "react";
import {
  TrendingUp,
  ShoppingCart,
  Wallet,
  Package,
  Users,
  Boxes,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Check,
  RotateCcw,
  Upload,
  Eye,
  ShieldCheck,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  fetchTenantPosOverview,
  removeAdminMember,
  saveAdminMember,
  savePlatformSettings,
} from "@/lib/data/saas-admin-store";
import { saveAppSettings, uploadCustomFont } from "@/lib/data/admin-store";
import { ALL_ADMIN_PERMISSIONS, isSuperAdminEmail } from "@/lib/supabase/config";
import {
  BUILTIN_FONTS,
  DEFAULT_APP_SETTINGS,
  THEME_PRESETS,
  applyThemeToDocument,
} from "@/lib/theme";
import { formatDateShort, formatNumber, formatTaka } from "@/lib/format";
import type {
  ActivityAction,
  ActivityLog,
  AdminPermission,
  AdminRole,
  AdminRoleRecord,
  AppThemeSettings,
  CustomFontEntry,
  Language,
  PlatformSettings,
  SaasBusinessSummary,
  TenantPosOverview,
} from "@/lib/types";

const ACTION_TONES: Record<ActivityAction, "info" | "success" | "warning" | "danger"> = {
  login: "info",
  create: "success",
  update: "warning",
  delete: "danger",
};

const TABLE_OPTIONS = [
  "all",
  "auth.sessions",
  "auth.admin_action",
  "saas.pos_inspection",
  "profiles",
  "products",
  "sales",
  "expenses",
  "orders",
  "subscription_plans",
  "subscriptions",
  "platform_invoices",
  "platform_payments",
  "platform_settings",
  "admin_users",
  "app_settings",
];

// ============================================================================
// 1. INDIVIDUAL BUSINESS POS OVERVIEW
// ============================================================================
export function SaasPosOverviewSection({
  lang,
  businesses,
  initialTenantId,
  notify,
}: {
  lang: Language;
  businesses: SaasBusinessSummary[];
  initialTenantId?: string;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const tenantId = selectedTenantId || initialTenantId || businesses[0]?.id || "";
  const setTenantId = (id: string) => setSelectedTenantId(id);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState<TenantPosOverview | null>(null);
  const [manualLoading, setManualLoading] = useState(false);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [subTab, setSubTab] = useState<"invoices" | "products" | "expenses">("invoices");
  const loading = manualLoading || (Boolean(tenantId) && loadedKey !== tenantId);

  const loadPos = async (id: string) => {
    if (!id) return;
    setManualLoading(true);
    try {
      const overview = await fetchTenantPosOverview(id, fromDate, toDate);
      setData(overview);
      setLoadedKey(id);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load POS overview");
    } finally {
      setManualLoading(false);
    }
  };

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    fetchTenantPosOverview(tenantId, "", "")
      .then((overview) => {
        if (cancelled) return;
        setData(overview);
        setLoadedKey(tenantId);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        notify("error", err instanceof Error ? err.message : "Failed to load POS overview");
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId, notify]);

  return (
    <div className="space-y-4">
      <div className="surface-card p-3 sm:p-4 flex flex-col lg:flex-row gap-2.5 lg:items-center">
        <select
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
          className="field-input flex-1"
          aria-label="Select business"
        >
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.business_name} ({b.email})
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="field-input lg:w-44"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="field-input lg:w-44"
        />
        <button type="button" onClick={() => void loadPos(tenantId)} className="btn-primary shrink-0">
          Apply Filter
        </button>
      </div>

      {loading || !data ? (
        <div className="surface-card p-8 text-center text-sm text-[#76827a]">
          Loading tenant POS overview...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Total Sales"
              value={formatTaka(data.total_sales, lang)}
              hint={`Gross Profit: ${formatTaka(data.gross_profit, lang)}`}
              tone="brand"
              icon={<TrendingUp className="w-4 h-4" />}
            />
            <StatCard
              label="Total Purchases"
              value={formatTaka(data.total_purchases, lang)}
              hint={`All Expenses: ${formatTaka(data.total_expenses, lang)}`}
              icon={<ShoppingCart className="w-4 h-4" />}
            />
            <StatCard
              label="Net Profit"
              value={formatTaka(data.net_profit, lang)}
              tone={data.net_profit >= 0 ? "brand" : "danger"}
              icon={<Wallet className="w-4 h-4" />}
            />
            <StatCard
              label="Stock Valuation"
              value={formatTaka(data.stock_value, lang)}
              hint={`${formatNumber(data.low_stock_count, lang)} low stock alerts`}
              tone={data.low_stock_count > 0 ? "warning" : "default"}
              icon={<Boxes className="w-4 h-4" />}
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Products"
              value={formatNumber(data.products_count, lang)}
              icon={<Package className="w-4 h-4" />}
            />
            <StatCard
              label="Customers"
              value={formatNumber(data.customers_count, lang)}
              icon={<Users className="w-4 h-4" />}
            />
            <StatCard
              label="Suppliers"
              value={formatNumber(data.suppliers_count, lang)}
              hint="Not tracked separately yet"
              icon={<Users className="w-4 h-4" />}
            />
            <StatCard
              label="Orders"
              value={formatNumber(data.orders_count, lang)}
              hint={`${data.invoices.length} recent invoices`}
              icon={<ShoppingCart className="w-4 h-4" />}
            />
          </div>

          <div className="inline-flex rounded-xl border border-[#e3e6de] bg-white p-1 gap-1">
            {(["invoices", "products", "expenses"] as const).map((tKey) => (
              <button
                key={tKey}
                type="button"
                onClick={() => setSubTab(tKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  subTab === tKey ? "bg-[var(--brand)] text-white" : "text-[#536058]"
                }`}
              >
                {tKey} ({data[tKey].length})
              </button>
            ))}
          </div>

          <div className="surface-card overflow-x-auto">
            {subTab === "invoices" && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Profit</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {data.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-bold">{inv.invoice_no}</td>
                      <td className="px-4 py-2.5">{inv.customer_name}</td>
                      <td className="px-4 py-2.5 text-xs text-[#536058]">{formatDateShort(inv.sale_date, lang)}</td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatTaka(inv.total_amount, lang)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#0c5540]">{formatTaka(inv.profit_total, lang)}</td>
                      <td className="px-4 py-2.5"><Badge tone={inv.payment_status === "paid" ? "success" : "warning"}>{inv.payment_status}</Badge></td>
                    </tr>
                  ))}
                  {data.invoices.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-xs text-[#76827a]">No sales invoices in this range.</td></tr>
                  )}
                </tbody>
              </table>
            )}
            {subTab === "products" && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-semibold">{p.name}</td>
                      <td className="px-4 py-2.5 text-xs text-[#536058]">{p.category}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatTaka(p.cost_price, lang)}</td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatTaka(p.selling_price, lang)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <Badge tone={p.stock_qty <= p.low_stock_threshold ? "danger" : "success"}>
                          {formatNumber(p.stock_qty, lang)} {p.unit}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {subTab === "expenses" && (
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
                  {data.expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5 font-semibold">{e.title}</td>
                      <td className="px-4 py-2.5 capitalize text-xs text-[#536058]">{e.category}</td>
                      <td className="px-4 py-2.5 text-xs text-[#536058]">{formatDateShort(e.expense_date, lang)}</td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#b42318]">{formatTaka(e.amount, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 2. ADMIN USERS & RBAC PERMISSIONS
// ============================================================================
export function SaasAdminsSection({
  admins,
  onRefresh,
  notify,
}: {
  admins: AdminRoleRecord[];
  onRefresh: () => Promise<void>;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRoleRecord | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<AdminRole>("admin");
  const [perms, setPerms] = useState<AdminPermission[]>(["overview", "businesses"]);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const openModal = (rec?: AdminRoleRecord) => {
    setEditing(rec ?? null);
    setEmail(rec?.email ?? "");
    setDisplayName(rec?.display_name ?? "");
    setRole(rec?.role ?? "support_admin");
    setPerms(rec?.permissions ?? ["overview", "businesses", "pos_overview"]);
    setIsActive(rec?.is_active ?? true);
    setModalOpen(true);
  };

  const togglePerm = (p: AdminPermission) => {
    setPerms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveAdminMember({
        id: editing?.id,
        email,
        display_name: displayName,
        role,
        permissions: role === "super_admin" ? ALL_ADMIN_PERMISSIONS.map((x) => x.key) : perms,
        is_active: isActive,
      });
      notify("success", "Admin role saved.");
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save admin");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (rec: AdminRoleRecord) => {
    setBusy(true);
    try {
      await removeAdminMember(rec.id, rec.email);
      notify("success", "Admin removed.");
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Remove failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#17201c]">Admin Users & RBAC Roles</h2>
          <p className="text-xs text-[#536058]">Primary Super Admin has full control. Secondary admins are strictly limited by backend-enforced permissions.</p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="w-4 h-4" />
          Add Admin Role
        </button>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eff1ec]">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-[#17201c] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--brand)]" />
                    {a.display_name || a.email}
                  </div>
                  <div className="text-xs text-[#76827a]">{a.email}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={a.role === "super_admin" ? "success" : "info"}>
                    {a.role}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs text-[#536058] max-w-sm">
                  {a.role === "super_admin"
                    ? "All platform permissions"
                    : a.permissions.join(", ") || "None"}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={a.is_active ? "success" : "danger"}>
                    {a.is_active ? "Active" : "Disabled"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => openModal(a)}
                      className="btn-secondary !min-h-[34px] !py-1 !px-2.5 !text-xs"
                    >
                      Edit
                    </button>
                    {!isSuperAdminEmail(a.email) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRemove(a)}
                        className="btn-secondary !min-h-[34px] !py-1 !px-2 !text-xs !text-[#b42318]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Admin Role" : "Add Admin User"} size="md">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Email *</label>
              <input
                type="email"
                className="field-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={Boolean(editing && isSuperAdminEmail(editing.email))}
                required
              />
            </div>
            <div>
              <label className="field-label">Display Name</label>
              <input className="field-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Role</label>
              <select
                className="field-input"
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                disabled={Boolean(editing && isSuperAdminEmail(editing.email))}
              >
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="billing_admin">Billing Admin</option>
                <option value="support_admin">Support Admin</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  disabled={Boolean(editing && isSuperAdminEmail(editing.email))}
                  className="w-4 h-4 accent-[#0f6a4f]"
                />
                Active Account
              </label>
            </div>
          </div>
          <div>
            <div className="field-label mb-2">Granular Permissions</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {ALL_ADMIN_PERMISSIONS.map((p) => (
                <label key={p.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={role === "super_admin" || perms.includes(p.key)}
                    disabled={role === "super_admin"}
                    onChange={() => togglePerm(p.key)}
                    className="w-4 h-4 accent-[#0f6a4f]"
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">Save Admin</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================================
// 3. IMMUTABLE ACTIVITY & AUDIT LOGS
// ============================================================================
export function SaasActivityLogsSection({
  logs,
  loading,
  logAction,
  setLogAction,
  logTable,
  setLogTable,
  logEmail,
  setLogEmail,
  logFrom,
  setLogFrom,
  logTo,
  setLogTo,
  onFilter,
}: {
  logs: ActivityLog[];
  loading: boolean;
  logAction: ActivityAction | "all";
  setLogAction: (v: ActivityAction | "all") => void;
  logTable: string;
  setLogTable: (v: string) => void;
  logEmail: string;
  setLogEmail: (v: string) => void;
  logFrom: string;
  setLogFrom: (v: string) => void;
  logTo: string;
  setLogTo: (v: string) => void;
  onFilter: () => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="surface-card p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        <input
          type="search"
          value={logEmail}
          onChange={(e) => setLogEmail(e.target.value)}
          placeholder="Filter by email..."
          className="field-input lg:col-span-2"
        />
        <select
          value={logAction}
          onChange={(e) => setLogAction(e.target.value as ActivityAction | "all")}
          className="field-input"
        >
          <option value="all">All Actions</option>
          <option value="login">login</option>
          <option value="create">create</option>
          <option value="update">update</option>
          <option value="delete">delete</option>
        </select>
        <select value={logTable} onChange={(e) => setLogTable(e.target.value)} className="field-input">
          {TABLE_OPTIONS.map((t) => (
            <option key={t} value={t}>{t === "all" ? "All Tables" : t}</option>
          ))}
        </select>
        <input type="date" value={logFrom} onChange={(e) => setLogFrom(e.target.value)} className="field-input" />
        <input type="date" value={logTo} onChange={(e) => setLogTo(e.target.value)} className="field-input" />
        <button type="button" onClick={onFilter} className="btn-primary">Filter</button>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#76827a]">Loading logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#76827a]">No activity logs match your filter.</div>
        ) : (
          <div className="divide-y divide-[#eff1ec]">
            {logs.map((log) => {
              const expanded = expandedId === log.id;
              return (
                <div key={log.id} className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : log.id)}
                    className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <Badge tone={ACTION_TONES[log.action]}>{log.action.toUpperCase()}</Badge>
                      <span className="text-xs font-mono font-semibold text-[#17201c]">{log.table_name}</span>
                      <span className="text-xs text-[#536058] truncate">{log.actor_email || "system"}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs text-[#76827a] tabular-nums">
                      <span>{log.created_at.replace("T", " ").slice(0, 16)}</span>
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>
                  {expanded && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-[#fdecea]/50 border border-[#f5c2bd] p-3 overflow-x-auto">
                        <div className="font-bold text-[#b42318] mb-1">Old Values</div>
                        <pre className="whitespace-pre-wrap break-all font-mono text-[11px]">
                          {log.old_values ? JSON.stringify(log.old_values, null, 2) : "—"}
                        </pre>
                      </div>
                      <div className="rounded-xl bg-[#e9f4ef]/70 border border-[#cde5db] p-3 overflow-x-auto">
                        <div className="font-bold text-[#0c5540] mb-1">New Values</div>
                        <pre className="whitespace-pre-wrap break-all font-mono text-[11px]">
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
  );
}

// ============================================================================
// 4. PLATFORM SETTINGS + GLOBAL THEME & FONTS
// ============================================================================
export function SaasSettingsSection({
  platformSettings,
  setPlatformSettings,
  appSettings,
  setAppSettings,
  notify,
}: {
  platformSettings: PlatformSettings;
  setPlatformSettings: (s: PlatformSettings) => void;
  appSettings: AppThemeSettings;
  setAppSettings: (s: AppThemeSettings) => void;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [draft, setDraft] = useState<PlatformSettings>(platformSettings);
  const [draftColor, setDraftColor] = useState(appSettings.theme_color);
  const [draftFontFamily, setDraftFontFamily] = useState(appSettings.font_family);
  const [draftFontUrl, setDraftFontUrl] = useState(appSettings.font_url);
  const [customFonts, setCustomFonts] = useState<CustomFontEntry[]>(appSettings.available_fonts);
  const [newFontName, setNewFontName] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [uploadingFont, setUploadingFont] = useState(false);

  const handleSavePlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await savePlatformSettings(draft);
      setPlatformSettings(saved);
      notify("success", "Platform settings saved.");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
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
      notify("success", "Global theme & font saved.");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Theme save failed");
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
      notify("success", "Theme reset to default.");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setSavingTheme(false);
    }
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fallbackName = file.name.replace(/\.woff2$/i, "").replace(/[-_]+/g, " ");
    setUploadingFont(true);
    try {
      const entry = await uploadCustomFont(file, newFontName.trim() || fallbackName);
      const nextFonts = [...customFonts.filter((f) => f.name !== entry.name), entry];
      setCustomFonts(nextFonts);
      setDraftFontFamily(entry.name);
      setDraftFontUrl(entry.url);
      setNewFontName("");
      notify("success", `Font "${entry.name}" uploaded. Click Save Theme to apply.`);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Font upload failed");
    } finally {
      setUploadingFont(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSavePlatform} className="surface-card p-5 space-y-5">
        <h2 className="text-base font-extrabold text-[#17201c]">Platform Branding & System Settings</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="field-label">Platform Name</label>
            <input className="field-input" value={draft.platform_name} onChange={(e) => setDraft({ ...draft, platform_name: e.target.value })} />
          </div>
          <div>
            <label className="field-label">Tagline</label>
            <input className="field-input" value={draft.platform_tagline} onChange={(e) => setDraft({ ...draft, platform_tagline: e.target.value })} />
          </div>
          <div>
            <label className="field-label">Logo URL</label>
            <input className="field-input" value={draft.platform_logo_url} onChange={(e) => setDraft({ ...draft, platform_logo_url: e.target.value })} />
          </div>
          <div>
            <label className="field-label">Default Currency</label>
            <select className="field-input" value={draft.default_currency} onChange={(e) => setDraft({ ...draft, default_currency: e.target.value })}>
              <option value="BDT">BDT (৳)</option>
              <option value="USD">USD ($)</option>
              <option value="INR">INR (₹)</option>
            </select>
          </div>
          <div>
            <label className="field-label">Support Email</label>
            <input type="email" className="field-input" value={draft.support_email} onChange={(e) => setDraft({ ...draft, support_email: e.target.value })} />
          </div>
          <div>
            <label className="field-label">Support Phone</label>
            <input className="field-input" value={draft.support_phone} onChange={(e) => setDraft({ ...draft, support_phone: e.target.value })} />
          </div>
        </div>

        {/* Payment Methods */}
        <div className="border-t border-[#e3e6de] pt-4 space-y-2.5">
          <h3 className="text-sm font-bold text-[#17201c]">Payment Methods</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {draft.payment_methods.map((pm, idx) => (
              <div key={pm.code} className="rounded-xl border border-[#e3e6de] p-3 space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pm.enabled}
                    onChange={(e) => {
                      const next = [...draft.payment_methods];
                      next[idx] = { ...pm, enabled: e.target.checked };
                      setDraft({ ...draft, payment_methods: next });
                    }}
                    className="w-4 h-4 accent-[#0f6a4f]"
                  />
                  {pm.label}
                </label>
                <input
                  className="field-input"
                  value={pm.instructions}
                  placeholder="Account / instructions"
                  onChange={(e) => {
                    const next = [...draft.payment_methods];
                    next[idx] = { ...pm, instructions: e.target.value };
                    setDraft({ ...draft, payment_methods: next });
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Notification Templates */}
        <div className="border-t border-[#e3e6de] pt-4 space-y-3">
          <h3 className="text-sm font-bold text-[#17201c]">Notification Templates</h3>
          <div>
            <label className="field-label">Renewal Reminder</label>
            <textarea
              rows={2}
              className="field-input"
              value={draft.notification_templates.renewal_reminder}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notification_templates: {
                    ...draft.notification_templates,
                    renewal_reminder: e.target.value,
                  },
                })
              }
            />
          </div>
          <div>
            <label className="field-label">Expiry Notice</label>
            <textarea
              rows={2}
              className="field-input"
              value={draft.notification_templates.expiry_notice}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notification_templates: {
                    ...draft.notification_templates,
                    expiry_notice: e.target.value,
                  },
                })
              }
            />
          </div>
          <div>
            <label className="field-label">Payment Receipt</label>
            <textarea
              rows={2}
              className="field-input"
              value={draft.notification_templates.payment_receipt}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notification_templates: {
                    ...draft.notification_templates,
                    payment_receipt: e.target.value,
                  },
                })
              }
            />
          </div>
        </div>

        {/* Email / SMTP Metadata (No plaintext passwords stored!) */}
        <div className="border-t border-[#e3e6de] pt-4 space-y-3">
          <h3 className="text-sm font-bold text-[#17201c]">Email Sender Configuration</h3>
          <p className="text-xs text-[#76827a]">Store SMTP passwords only in server environment variables, never in the database or browser.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input className="field-input" placeholder="Sender Name" value={draft.email_settings.sender_name} onChange={(e) => setDraft({ ...draft, email_settings: { ...draft.email_settings, sender_name: e.target.value } })} />
            <input className="field-input" placeholder="Sender Email" value={draft.email_settings.sender_email} onChange={(e) => setDraft({ ...draft, email_settings: { ...draft.email_settings, sender_email: e.target.value } })} />
            <input className="field-input" placeholder="SMTP Host" value={draft.email_settings.smtp_host} onChange={(e) => setDraft({ ...draft, email_settings: { ...draft.email_settings, smtp_host: e.target.value } })} />
            <input type="number" className="field-input tabular-nums" placeholder="Port" value={draft.email_settings.smtp_port} onChange={(e) => setDraft({ ...draft, email_settings: { ...draft.email_settings, smtp_port: Number(e.target.value) || 587 } })} />
          </div>
        </div>

        {/* Maintenance & Signups */}
        <div className="border-t border-[#e3e6de] pt-4 space-y-3">
          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.allow_new_signups}
                onChange={(e) => setDraft({ ...draft, allow_new_signups: e.target.checked })}
                className="w-4 h-4 accent-[#0f6a4f]"
              />
              Allow New Business Signups
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#b42318]">
              <input
                type="checkbox"
                checked={draft.maintenance_mode}
                onChange={(e) => setDraft({ ...draft, maintenance_mode: e.target.checked })}
                className="w-4 h-4 accent-[#b42318]"
              />
              Enable Maintenance Mode
            </label>
          </div>
          {draft.maintenance_mode && (
            <textarea
              rows={2}
              className="field-input"
              value={draft.maintenance_message}
              onChange={(e) => setDraft({ ...draft, maintenance_message: e.target.value })}
              placeholder="Maintenance notice displayed to users..."
            />
          )}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Check className="w-4 h-4" />
            {saving ? "Saving..." : "Save Platform Settings"}
          </button>
        </div>
      </form>

      {/* Preserved Global Theme & Fonts Manager */}
      <div className="surface-card p-5 space-y-4">
        <h2 className="text-base font-extrabold text-[#17201c]">Global Theme Color & Fonts</h2>
        <div className="flex flex-wrap gap-2">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.hex}
              type="button"
              onClick={() => setDraftColor(preset.hex)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                draftColor.toLowerCase() === preset.hex.toLowerCase()
                  ? "border-[#17201c] bg-[#f6f7f4]"
                  : "border-[#e3e6de]"
              }`}
            >
              <span className="w-4 h-4 rounded-full" style={{ backgroundColor: preset.hex }} />
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input type="color" value={draftColor} onChange={(e) => setDraftColor(e.target.value)} className="w-12 h-11 rounded-lg border border-[#e3e6de] bg-white p-1" />
          <input type="text" value={draftColor} onChange={(e) => setDraftColor(e.target.value)} className="field-input max-w-[160px] font-mono uppercase" />
          <select
            value={draftFontFamily}
            onChange={(e) => {
              const chosen = e.target.value;
              setDraftFontFamily(chosen);
              const custom = customFonts.find((f) => f.name === chosen);
              setDraftFontUrl(custom ? custom.url : "");
            }}
            className="field-input max-w-xs"
          >
            {BUILTIN_FONTS.map((f) => (
              <option key={f.name} value={f.name}>{f.label}</option>
            ))}
            {customFonts.map((f) => (
              <option key={f.name} value={f.name}>{f.name} (.woff2)</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newFontName}
            onChange={(e) => setNewFontName(e.target.value)}
            placeholder="Custom font display name..."
            className="field-input max-w-xs"
          />
          <label className="btn-secondary cursor-pointer w-fit">
            <Upload className="w-4 h-4" />
            <span>{uploadingFont ? "..." : "Upload .woff2"}</span>
            <input type="file" accept=".woff2,font/woff2" className="sr-only" onChange={(e) => void handleFontUpload(e)} disabled={uploadingFont} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              applyThemeToDocument({
                theme_color: draftColor,
                font_family: draftFontFamily,
                font_url: draftFontUrl,
                available_fonts: customFonts,
              })
            }
          >
            <Eye className="w-4 h-4" />
            Preview Live
          </button>
          <button type="button" disabled={savingTheme} onClick={() => void handleSaveTheme()} className="btn-primary">
            <Check className="w-4 h-4" />
            Save Theme for All Users
          </button>
          <button type="button" disabled={savingTheme} onClick={() => void handleResetTheme()} className="btn-secondary">
            <RotateCcw className="w-4 h-4" />
            Reset Default
          </button>
        </div>
      </div>
    </div>
  );
}
