"use client";

import React, { useState } from "react";
import { Plus, Pencil, CalendarPlus, Bell, Check, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  saveSubscription,
  upsertSubscriptionPlan,
} from "@/lib/data/saas-admin-store";
import { formatTaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import type {
  BillingCycle,
  Language,
  PlanLimits,
  SaasBusinessSummary,
  SaasSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/lib/types";

const SUB_TONES: Record<SubscriptionStatus, "success" | "info" | "warning" | "danger" | "neutral"> = {
  active: "success",
  trialing: "info",
  past_due: "warning",
  suspended: "danger",
  cancelled: "neutral",
  expired: "danger",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(0, 10);
}

export function SaasSubscriptionsSection({
  lang,
  businesses,
  plans,
  subscriptions,
  onRefresh,
  notify,
}: {
  lang: Language;
  businesses: SaasBusinessSummary[];
  plans: SubscriptionPlan[];
  subscriptions: SaasSubscription[];
  onRefresh: () => Promise<void>;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SaasSubscription | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [planId, setPlanId] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [status, setStatus] = useState<SubscriptionStatus>("active");
  const [price, setPrice] = useState("0");
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const openEdit = (sub?: SaasSubscription) => {
    setEditing(sub ?? null);
    setTenantId(sub?.tenant_id ?? businesses[0]?.id ?? "");
    const targetPlan =
      plans.find((p) => p.id === sub?.plan_id) ?? plans[1] ?? plans[0];
    setPlanId(targetPlan?.id ?? "");
    setCycle(sub?.billing_cycle ?? "monthly");
    setStatus(sub?.status ?? "active");
    setPrice(String(sub?.price_amount ?? targetPlan?.price_monthly ?? 0));
    setExpiryDate(
      sub?.current_period_end
        ? sub.current_period_end.slice(0, 10)
        : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    );
    setNotes(sub?.notes ?? "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || !planId) return;
    setBusy(true);
    try {
      await saveSubscription({
        id: editing?.id,
        tenant_id: tenantId,
        plan_id: planId,
        billing_cycle: cycle,
        status,
        price_amount: Number(price) || 0,
        current_period_end: new Date(`${expiryDate}T23:59:59Z`).toISOString(),
        notes,
      });
      notify("success", "Subscription updated.");
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save subscription");
    } finally {
      setBusy(false);
    }
  };

  const handleExtendDays = async (sub: SaasSubscription, days: number) => {
    const base = Math.max(
      new Date().getTime(),
      new Date(sub.current_period_end).getTime()
    );
    const nextEnd = new Date(base + days * 86400000).toISOString();
    setBusy(true);
    try {
      await saveSubscription({
        id: sub.id,
        tenant_id: sub.tenant_id,
        plan_id: sub.plan_id ?? plans[0]?.id ?? "",
        billing_cycle: sub.billing_cycle,
        status: "active",
        price_amount: sub.price_amount,
        current_period_end: nextEnd,
        notes: sub.notes,
      });
      notify("success", `Extended by ${days} days.`);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to extend");
    } finally {
      setBusy(false);
    }
  };

  const handleRenewalNotice = async (sub: SaasSubscription) => {
    setBusy(true);
    try {
      await saveSubscription({
        id: sub.id,
        tenant_id: sub.tenant_id,
        plan_id: sub.plan_id ?? plans[0]?.id ?? "",
        billing_cycle: sub.billing_cycle,
        status: sub.status,
        price_amount: sub.price_amount,
        current_period_end: sub.current_period_end,
        renewal_notice_sent_at: new Date().toISOString(),
        notes: sub.notes,
      });
      notify("success", `Renewal notice logged for ${sub.tenant_name ?? "business"}.`);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Notice failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#17201c]">
            {t(lang, "Tenant Subscriptions", "সাবস্ক্রিপশন ব্যবস্থাপনা")}
          </h2>
          <p className="text-xs text-[#536058]">
            Upgrade/downgrade plans, extend expiry dates, suspend/cancel, and track renewal notices.
          </p>
        </div>
        <button type="button" onClick={() => openEdit()} className="btn-primary">
          <Plus className="w-4 h-4" />
          Assign Plan
        </button>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Plan / Cycle</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eff1ec]">
            {subscriptions.map((s) => (
              <tr key={s.id} className="hover:bg-[#f9faf8]">
                <td className="px-4 py-3">
                  <div className="font-bold text-[#17201c]">{s.tenant_name}</div>
                  <div className="text-xs text-[#76827a]">{s.tenant_email}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#17201c]">{s.plan_name}</div>
                  <div className="text-xs text-[#76827a] capitalize">{s.billing_cycle}</div>
                </td>
                <td className="px-4 py-3 font-bold tabular-nums">
                  {formatTaka(s.price_amount, lang)}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={SUB_TONES[s.status]}>{s.status}</Badge>
                </td>
                <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                  <div>{fmtDate(s.current_period_end)}</div>
                  {s.renewal_notice_sent_at && (
                    <div className="text-[#0c5540]">Notified {fmtDate(s.renewal_notice_sent_at)}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleExtendDays(s, 30)}
                      className="btn-secondary !min-h-[34px] !py-1 !px-2 !text-xs"
                      title="Extend 30 days"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      +30d
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRenewalNotice(s)}
                      className="btn-secondary !min-h-[34px] !py-1 !px-2 !text-xs"
                      title="Send renewal reminder"
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="btn-primary !min-h-[34px] !py-1 !px-2.5 !text-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Update Subscription" : "Assign Subscription Plan"}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="field-label">Business</label>
            <select
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              disabled={Boolean(editing)}
              className="field-input"
              required
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.business_name} ({b.email})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Plan</label>
              <select
                value={planId}
                onChange={(e) => {
                  const next = plans.find((p) => p.id === e.target.value);
                  setPlanId(e.target.value);
                  if (next) {
                    setPrice(
                      String(
                        cycle === "yearly" ? next.price_yearly : next.price_monthly
                      )
                    );
                  }
                }}
                className="field-input"
                required
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Billing Cycle</label>
              <select
                value={cycle}
                onChange={(e) => {
                  const c = e.target.value as BillingCycle;
                  setCycle(c);
                  const p = plans.find((x) => x.id === planId);
                  if (p) {
                    setPrice(
                      String(
                        c === "yearly"
                          ? p.price_yearly
                          : c === "custom"
                            ? p.price_custom ?? p.price_monthly
                            : p.price_monthly
                      )
                    );
                  }
                }}
                className="field-input"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                className="field-input"
              >
                <option value="trialing">Trialing</option>
                <option value="active">Active</option>
                <option value="past_due">Past Due</option>
                <option value="suspended">Suspended</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="field-label">Price (BDT)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="field-label">Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="field-input"
                required
              />
            </div>
          </div>

          <div>
            <label className="field-label">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="field-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Saving..." : "Save Subscription"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SaasPlansSection({
  lang,
  plans,
  onRefresh,
  notify,
}: {
  lang: Language;
  plans: SubscriptionPlan[];
  onRefresh: () => Promise<void>;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [monthly, setMonthly] = useState("0");
  const [yearly, setYearly] = useState("0");
  const [customPrice, setCustomPrice] = useState("");
  const [trialDays, setTrialDays] = useState("14");
  const [isActive, setIsActive] = useState(true);
  const [featuresText, setFeaturesText] = useState("");
  const [limits, setLimits] = useState<PlanLimits>({
    max_products: 200,
    max_monthly_sales: 1000,
    max_users: 2,
    whatsapp_invoice: true,
    reports_export: true,
    custom_branding: false,
    priority_support: false,
  });
  const [busy, setBusy] = useState(false);

  const openModal = (p?: SubscriptionPlan) => {
    setEditing(p ?? null);
    setName(p?.name ?? "");
    setSlug(p?.slug ?? "");
    setDescription(p?.description ?? "");
    setMonthly(String(p?.price_monthly ?? 0));
    setYearly(String(p?.price_yearly ?? 0));
    setCustomPrice(p?.price_custom !== null && p?.price_custom !== undefined ? String(p.price_custom) : "");
    setTrialDays(String(p?.trial_days ?? 14));
    setIsActive(p?.is_active ?? true);
    setFeaturesText((p?.features ?? []).join("\n"));
    setLimits(
      p?.limits ?? {
        max_products: 200,
        max_monthly_sales: 1000,
        max_users: 2,
        whatsapp_invoice: true,
        reports_export: true,
        custom_branding: false,
        priority_support: false,
      }
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await upsertSubscriptionPlan({
        id: editing?.id,
        slug: (slug || name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: name.trim(),
        description: description.trim(),
        price_monthly: Number(monthly) || 0,
        price_yearly: Number(yearly) || 0,
        price_custom: customPrice.trim() === "" ? null : Number(customPrice),
        currency: "BDT",
        trial_days: Math.max(0, Number(trialDays) || 0),
        is_active: isActive,
        sort_order: editing?.sort_order ?? plans.length + 1,
        limits,
        features: featuresText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      notify("success", "Subscription plan saved.");
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save plan");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#17201c]">
            {t(lang, "Subscription Plans", "সাবস্ক্রিপশন প্ল্যান")}
          </h2>
          <p className="text-xs text-[#536058]">
            Manage Free, Basic, Standard, Professional, Enterprise pricing, trials, and feature limits.
          </p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="w-4 h-4" />
          New Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans.map((p) => (
          <div key={p.id} className="surface-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#17201c]">{p.name}</h3>
                  <p className="text-xs text-[#536058] mt-0.5">{p.description}</p>
                </div>
                <Badge tone={p.is_active ? "success" : "neutral"}>
                  {p.is_active ? "Active" : "Hidden"}
                </Badge>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-extrabold tabular-nums text-[#17201c]">
                  {formatTaka(p.price_monthly, lang)}
                </span>
                <span className="text-xs text-[#76827a]">/ mo</span>
                <span className="text-xs text-[#536058] ml-2 tabular-nums">
                  ({formatTaka(p.price_yearly, lang)} / yr)
                </span>
              </div>
              <div className="text-xs text-[#536058] space-y-1 border-t border-[#eff1ec] pt-2.5">
                <div>Trial: <strong>{p.trial_days} days</strong></div>
                <div>
                  Products: <strong>{p.limits.max_products < 0 ? "Unlimited" : p.limits.max_products}</strong> ·
                  Sales/mo: <strong>{p.limits.max_monthly_sales < 0 ? "Unlimited" : p.limits.max_monthly_sales}</strong> ·
                  Users: <strong>{p.limits.max_users < 0 ? "Unlimited" : p.limits.max_users}</strong>
                </div>
              </div>
              <ul className="space-y-1 text-xs text-[#17201c]">
                {p.features.map((f, i) => (
                  <li key={i} className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge tone={p.limits.reports_export ? "success" : "neutral"}>
                  {p.limits.reports_export ? <Check className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  CSV Export
                </Badge>
                <Badge tone={p.limits.custom_branding ? "success" : "neutral"}>
                  {p.limits.custom_branding ? <Check className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  Branding
                </Badge>
                <Badge tone={p.limits.priority_support ? "success" : "neutral"}>
                  {p.limits.priority_support ? <Check className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  Priority Support
                </Badge>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModal(p)}
              className="btn-secondary w-full"
            >
              <Pencil className="w-4 h-4" />
              Edit Plan & Limits
            </button>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Create Subscription Plan"}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Plan Name *</label>
              <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="field-label">Slug</label>
              <input className="field-input font-mono" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="standard" />
            </div>
          </div>
          <div>
            <label className="field-label">Description</label>
            <input className="field-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="field-label">Monthly (BDT)</label>
              <input type="number" min="0" className="field-input tabular-nums" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Yearly (BDT)</label>
              <input type="number" min="0" className="field-input tabular-nums" value={yearly} onChange={(e) => setYearly(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Custom Price</label>
              <input type="number" min="0" className="field-input tabular-nums" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} placeholder="Optional" />
            </div>
            <div>
              <label className="field-label">Trial Days</label>
              <input type="number" min="0" className="field-input tabular-nums" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="field-label">Max Products (-1=Unlim)</label>
              <input
                type="number"
                className="field-input tabular-nums"
                value={limits.max_products}
                onChange={(e) => setLimits({ ...limits, max_products: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label">Max Sales/Mo</label>
              <input
                type="number"
                className="field-input tabular-nums"
                value={limits.max_monthly_sales}
                onChange={(e) => setLimits({ ...limits, max_monthly_sales: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label">Max Users</label>
              <input
                type="number"
                className="field-input tabular-nums"
                value={limits.max_users}
                onChange={(e) => setLimits({ ...limits, max_users: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs pt-1">
            {(
              [
                ["whatsapp_invoice", "WhatsApp Invoice"],
                ["reports_export", "CSV Report Export"],
                ["custom_branding", "Custom Branding"],
                ["priority_support", "Priority Support"],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={limits[k]}
                  onChange={(e) => setLimits({ ...limits, [k]: e.target.checked })}
                  className="w-4 h-4 accent-[#0f6a4f]"
                />
                {lbl}
              </label>
            ))}
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#0f6a4f]"
              />
              Plan Active
            </label>
          </div>
          <div>
            <label className="field-label">Features (one per line)</label>
            <textarea
              rows={4}
              className="field-input"
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Saving..." : "Save Plan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
