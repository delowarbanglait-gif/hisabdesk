"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Eye,
  CheckCircle2,
  PauseCircle,
  Ban,
  Trash2,
  Mail,
  KeyRound,
  LogOut,
  BarChart3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  deleteBusinessTenant,
  executeOwnerAuthAction,
  updateBusinessStatus,
} from "@/lib/data/saas-admin-store";
import { isSuperAdminEmail } from "@/lib/supabase/config";
import { formatNumber, formatTaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import type {
  ActivityLog,
  Language,
  SaasBusinessSummary,
  TenantAccountStatus,
} from "@/lib/types";

interface BusinessesProps {
  lang: Language;
  businesses: SaasBusinessSummary[];
  logs: ActivityLog[];
  onRefresh: () => Promise<void>;
  onInspectPos: (tenantId: string) => void;
  notify: (type: "success" | "error", msg: string) => void;
}

const STATUS_TONES: Record<TenantAccountStatus, "success" | "warning" | "danger"> = {
  active: "success",
  suspended: "warning",
  blocked: "danger",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function SaasBusinessesSection({
  lang,
  businesses,
  logs,
  onRefresh,
  onInspectPos,
  notify,
}: BusinessesProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TenantAccountStatus | "all">("all");
  const [selected, setSelected] = useState<SaasBusinessSummary | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SaasBusinessSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((b) => {
      if (statusFilter !== "all" && b.account_status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.business_name.toLowerCase().includes(q) ||
        b.owner_name.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q)
      );
    });
  }, [businesses, search, statusFilter]);

  const tenantLogs = useMemo(() => {
    if (!selected) return [];
    return logs
      .filter(
        (l) =>
          l.user_id === selected.id ||
          l.actor_email.toLowerCase() === selected.email.toLowerCase()
      )
      .slice(0, 12);
  }, [logs, selected]);

  const handleStatusChange = async (
    tenant: SaasBusinessSummary,
    next: TenantAccountStatus
  ) => {
    setBusy(true);
    try {
      await updateBusinessStatus(tenant.id, next, statusReason.trim());
      notify("success", `Account marked as ${next}.`);
      setStatusReason("");
      await onRefresh();
      setSelected((prev) =>
        prev && prev.id === tenant.id
          ? { ...prev, account_status: next, status_reason: statusReason.trim() }
          : prev
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Status update failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAuthAction = async (
    action: "change_email" | "send_password_reset" | "force_logout_all" | "suspend_owner" | "reactivate_owner"
  ) => {
    if (!selected) return;
    setBusy(true);
    try {
      let msg = "";
      if (action === "change_email") {
        if (!newEmail.trim()) throw new Error("Enter a new email address.");
        msg = await executeOwnerAuthAction({
          action: "change_email",
          userId: selected.id,
          newEmail: newEmail.trim(),
        });
        setNewEmail("");
      } else if (action === "send_password_reset") {
        msg = await executeOwnerAuthAction({
          action: "send_password_reset",
          userId: selected.id,
          email: selected.email,
        });
      } else if (action === "force_logout_all") {
        msg = await executeOwnerAuthAction({
          action: "force_logout_all",
          userId: selected.id,
        });
      } else if (action === "suspend_owner") {
        msg = await executeOwnerAuthAction({
          action: "suspend_owner",
          userId: selected.id,
          reason: statusReason.trim(),
        });
      } else {
        msg = await executeOwnerAuthAction({
          action: "reactivate_owner",
          userId: selected.id,
        });
      }
      notify("success", msg);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteBusinessTenant(deleteTarget.id);
      notify("success", `${deleteTarget.business_name} deleted.`);
      setDeleteTarget(null);
      setSelected(null);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              lang,
              "Search business, owner, email or phone...",
              "ব্যবসা, মালিক, ইমেইল বা ফোন..."
            )}
            className="field-input !pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TenantAccountStatus | "all")}
          className="field-input sm:w-48"
        >
          <option value="all">{t(lang, "All Statuses", "সকল স্ট্যাটাস")}</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
              <th className="px-4 py-3">{t(lang, "Business / Owner", "ব্যবসা / মালিক")}</th>
              <th className="px-4 py-3">{t(lang, "Contact", "যোগাযোগ")}</th>
              <th className="px-4 py-3">{t(lang, "Plan & Status", "প্ল্যান ও স্ট্যাটাস")}</th>
              <th className="px-4 py-3">{t(lang, "Usage", "ব্যবহার")}</th>
              <th className="px-4 py-3">{t(lang, "Registered", "রেজিস্ট্রেশন")}</th>
              <th className="px-4 py-3 text-right">{t(lang, "Actions", "অ্যাকশন")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eff1ec]">
            {filtered.map((b) => (
              <tr key={b.id} className="hover:bg-[#f9faf8]">
                <td className="px-4 py-3">
                  <div className="font-bold text-[#17201c]">{b.business_name}</div>
                  <div className="text-xs text-[#76827a]">{b.owner_name || "—"}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div className="text-[#17201c]">{b.email}</div>
                  <div className="text-[#76827a]">{b.phone || "—"}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="info">{b.subscription?.plan_name ?? "Free"}</Badge>
                    <Badge tone={STATUS_TONES[b.account_status]}>
                      {b.account_status}
                    </Badge>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                  <div>{formatNumber(b.sales_count, lang)} sales · {formatTaka(b.total_pos_sales, lang)}</div>
                  <div>{formatNumber(b.products_count, lang)} products · {formatNumber(b.orders_count, lang)} orders</div>
                </td>
                <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                  <div>{fmtDate(b.signup_date)}</div>
                  <div className="text-[#76827a]">Last: {fmtDate(b.last_login)}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectPos(b.id)}
                      className="btn-secondary !min-h-[36px] !py-1.5 !px-2.5 !text-xs"
                      title="POS Overview"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>POS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(b);
                        setStatusReason(b.status_reason || "");
                        setNewEmail(b.email);
                      }}
                      className="btn-primary !min-h-[36px] !py-1.5 !px-2.5 !text-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t(lang, "Manage", "দেখুন")}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#76827a]">
                  {t(lang, "No businesses match your search.", "কোনো ব্যবসা পাওয়া যায়নি।")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Business Profile & Owner Account Controls Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.business_name ?? ""}
        subtitle={selected?.email}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">Owner</div>
                <div className="font-bold text-[#17201c] mt-0.5">{selected.owner_name || "—"}</div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">Phone</div>
                <div className="font-bold text-[#17201c] mt-0.5">{selected.phone || "—"}</div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">Plan</div>
                <div className="font-bold text-[#17201c] mt-0.5">
                  {selected.subscription?.plan_name ?? "Free"} ({selected.subscription?.status ?? "active"})
                </div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">Status</div>
                <div className="mt-1">
                  <Badge tone={STATUS_TONES[selected.account_status]}>
                    {selected.account_status}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Tenant Account Status Controls */}
            <div className="rounded-xl border border-[#e3e6de] p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#17201c]">
                {t(lang, "Business Status Controls", "ব্যবসার স্ট্যাটাস নিয়ন্ত্রণ")}
              </h3>
              <input
                type="text"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Reason (optional, saved for audit)"
                className="field-input"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusChange(selected, "active")}
                  className="btn-primary !min-h-[40px]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Activate / Reactivate
                </button>
                <button
                  type="button"
                  disabled={busy || isSuperAdminEmail(selected.email)}
                  onClick={() => void handleStatusChange(selected, "suspended")}
                  className="btn-secondary !min-h-[40px]"
                >
                  <PauseCircle className="w-4 h-4" />
                  Suspend
                </button>
                <button
                  type="button"
                  disabled={busy || isSuperAdminEmail(selected.email)}
                  onClick={() => void handleStatusChange(selected, "blocked")}
                  className="btn-secondary !min-h-[40px] !text-[#b42318]"
                >
                  <Ban className="w-4 h-4" />
                  Block
                </button>
                {!isSuperAdminEmail(selected.email) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(selected)}
                    className="btn-danger !min-h-[40px] ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Business
                  </button>
                )}
              </div>
            </div>

            {/* Owner Auth Controls (server-side protected) */}
            <div className="rounded-xl border border-[#e3e6de] p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#17201c]">
                  {t(lang, "Owner Account Control", "মালিকের অ্যাকাউন্ট নিয়ন্ত্রণ")}
                </h3>
                <p className="text-xs text-[#76827a]">
                  Executed securely on the server via `/api/admin/auth-action` (requires `SUPABASE_SERVICE_ROLE_KEY` in server env).
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="New registered email"
                  className="field-input flex-1"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAuthAction("change_email")}
                  className="btn-secondary shrink-0"
                >
                  <Mail className="w-4 h-4" />
                  Change Email
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAuthAction("send_password_reset")}
                  className="btn-secondary"
                >
                  <KeyRound className="w-4 h-4" />
                  Send Password Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAuthAction("force_logout_all")}
                  className="btn-secondary"
                >
                  <LogOut className="w-4 h-4" />
                  Force Logout All Devices
                </button>
              </div>
            </div>

            {/* Account Activity History */}
            <div className="rounded-xl border border-[#e3e6de] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#17201c]">
                {t(lang, "Recent Account Activity & Logins", "সাম্প্রতিক লগইন ও অ্যাক্টিভিটি")}
              </h3>
              {tenantLogs.length === 0 ? (
                <p className="text-xs text-[#76827a]">No recorded activity for this account yet.</p>
              ) : (
                <div className="divide-y divide-[#eff1ec] max-h-48 overflow-y-auto">
                  {tenantLogs.map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge tone={l.action === "delete" ? "danger" : l.action === "login" ? "info" : "neutral"}>
                          {l.action}
                        </Badge>
                        <span className="font-mono text-[#17201c] truncate">{l.table_name}</span>
                      </div>
                      <span className="text-[#76827a] tabular-nums shrink-0">
                        {fmtDate(l.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={t(lang, "Permanently Delete Business?", "ব্যবসা স্থায়ীভাবে মুছবেন?")}
        description={`This removes ${deleteTarget?.business_name ?? "this business"} and all of its sales, products, expenses, orders, subscriptions, and billing records. This action cannot be undone.`}
        confirmLabel={t(lang, "Delete Permanently", "স্থায়ীভাবে মুছুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={busy}
      />
    </div>
  );
}
