"use client";

import React, { useState } from "react";
import {
  Plus,
  CheckCircle2,
  RotateCcw,
  Printer,
  FileText,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  createPlatformInvoice,
  recordManualPayment,
  updatePaymentStatus,
} from "@/lib/data/saas-admin-store";
import { formatTaka } from "@/lib/format";
import type {
  Language,
  PlatformInvoice,
  PlatformInvoiceStatus,
  PlatformPayment,
  PlatformPaymentMethod,
  PlatformPaymentStatus,
  PlatformSettings,
  SaasBusinessSummary,
} from "@/lib/types";

const PAY_TONES: Record<PlatformPaymentStatus, "success" | "warning" | "danger" | "neutral"> = {
  paid: "success",
  pending: "warning",
  failed: "danger",
  refunded: "neutral",
};

const INV_TONES: Record<PlatformInvoiceStatus, "success" | "warning" | "danger" | "neutral" | "info"> = {
  paid: "success",
  unpaid: "danger",
  pending: "warning",
  failed: "danger",
  refunded: "neutral",
  void: "neutral",
};

export function SaasPaymentsSection({
  lang,
  businesses,
  invoices,
  payments,
  onRefresh,
  notify,
}: {
  lang: Language;
  businesses: SaasBusinessSummary[];
  invoices: PlatformInvoice[];
  payments: PlatformPayment[];
  onRefresh: () => Promise<void>;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [filterStatus, setFilterStatus] = useState<PlatformPaymentStatus | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [tenantId, setTenantId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PlatformPaymentMethod>("bkash");
  const [refNo, setRefNo] = useState("");
  const [status, setStatus] = useState<PlatformPaymentStatus>("paid");
  const [notes, setNotes] = useState("");
  const [refundTarget, setRefundTarget] = useState<PlatformPayment | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [busy, setBusy] = useState(false);

  const visible = payments.filter(
    (p) => filterStatus === "all" || p.status === filterStatus
  );

  const openRecord = () => {
    setTenantId(businesses[0]?.id ?? "");
    setInvoiceId("");
    setAmount("");
    setMethod("bkash");
    setRefNo("");
    setStatus("paid");
    setNotes("");
    setModalOpen(true);
  };

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || Number(amount) <= 0) return;
    setBusy(true);
    try {
      await recordManualPayment({
        tenant_id: tenantId,
        invoice_id: invoiceId || null,
        amount: Number(amount),
        method,
        reference_no: refNo.trim(),
        status,
        notes: notes.trim(),
      });
      notify("success", "Payment recorded.");
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (p: PlatformPayment, next: PlatformPaymentStatus) => {
    if (next === "refunded") {
      setRefundTarget(p);
      setRefundReason("");
      return;
    }
    setBusy(true);
    try {
      await updatePaymentStatus(p.id, next);
      notify("success", `Payment marked as ${next}.`);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || !refundReason.trim()) return;
    setBusy(true);
    try {
      await updatePaymentStatus(refundTarget.id, "refunded", refundReason.trim());
      notify("success", "Payment refunded and logged.");
      setRefundTarget(null);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Refund failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as PlatformPaymentStatus | "all")}
            className="field-input w-44"
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid / Verified</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <button type="button" onClick={openRecord} className="btn-primary">
          <Plus className="w-4 h-4" />
          Record Manual Payment
        </button>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Method / Ref</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eff1ec]">
            {visible.map((p) => (
              <tr key={p.id} className="hover:bg-[#f9faf8]">
                <td className="px-4 py-3">
                  <div className="font-bold text-[#17201c]">{p.tenant_name}</div>
                  <div className="text-xs text-[#76827a]">{p.tenant_email}</div>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{p.invoice_no || "—"}</td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-semibold uppercase">{p.method}</div>
                  <div className="font-mono text-[#76827a]">{p.reference_no || "—"}</div>
                </td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">
                  {formatTaka(p.amount, lang)}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={PAY_TONES[p.status]}>{p.status}</Badge>
                  {p.refund_reason && (
                    <div className="text-[11px] text-[#76827a] mt-0.5 max-w-[160px] truncate">
                      {p.refund_reason}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#536058] tabular-nums">
                  {p.paid_at.slice(0, 10)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    {p.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStatus(p, "paid")}
                          className="btn-primary !min-h-[34px] !py-1 !px-2.5 !text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStatus(p, "failed")}
                          className="btn-secondary !min-h-[34px] !py-1 !px-2 !text-xs !text-[#b42318]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {p.status === "paid" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStatus(p, "refunded")}
                        className="btn-secondary !min-h-[34px] !py-1 !px-2.5 !text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Refund
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Manual Payment" size="md">
        <form onSubmit={handleRecord} className="space-y-3.5">
          <div>
            <label className="field-label">Business *</label>
            <select className="field-input" value={tenantId} onChange={(e) => setTenantId(e.target.value)} required>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.business_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Link Invoice (optional)</label>
            <select
              className="field-input"
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const inv = invoices.find((i) => i.id === e.target.value);
                if (inv) setAmount(String(inv.due_amount || inv.total_amount));
              }}
            >
              <option value="">— No linked invoice —</option>
              {invoices
                .filter((i) => !tenantId || i.tenant_id === tenantId)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoice_no} — {formatTaka(i.total_amount, lang)} ({i.status})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Amount (BDT) *</label>
              <input type="number" min="1" step="0.01" className="field-input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <label className="field-label">Method</label>
              <select className="field-input" value={method} onChange={(e) => setMethod(e.target.value as PlatformPaymentMethod)}>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="bank">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="manual">Manual</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Transaction Reference</label>
              <input className="field-input font-mono" value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="TrxID / Slip No" />
            </div>
            <div>
              <label className="field-label">Status</label>
              <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value as PlatformPaymentStatus)}>
                <option value="paid">Paid / Verified</option>
                <option value="pending">Pending Verification</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Notes</label>
            <textarea className="field-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Saving..." : "Save Payment"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(refundTarget)} onClose={() => setRefundTarget(null)} title="Issue Refund" size="sm">
        <form onSubmit={handleConfirmRefund} className="space-y-3.5">
          <p className="text-xs text-[#536058]">
            Refunding <strong>{formatTaka(refundTarget?.amount ?? 0, lang)}</strong> for{" "}
            <strong>{refundTarget?.tenant_name}</strong>. This action is recorded in the audit log.
          </p>
          <div>
            <label className="field-label">Refund Reason *</label>
            <textarea
              className="field-input"
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Explain the reason for this refund..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRefundTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-danger">Confirm Refund</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SaasInvoicesSection({
  lang,
  businesses,
  invoices,
  platformSettings,
  onRefresh,
  notify,
}: {
  lang: Language;
  businesses: SaasBusinessSummary[];
  invoices: PlatformInvoice[];
  platformSettings: PlatformSettings;
  onRefresh: () => Promise<void>;
  notify: (type: "success" | "error", msg: string) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [viewInv, setViewInv] = useState<PlatformInvoice | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [planName, setPlanName] = useState("Standard (Monthly)");
  const [subtotal, setSubtotal] = useState("990");
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<PlatformInvoiceStatus>("unpaid");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setBusy(true);
    try {
      await createPlatformInvoice({
        tenant_id: tenantId,
        plan_name: planName.trim(),
        subtotal: Number(subtotal) || 0,
        discount: Number(discount) || 0,
        tax: Number(tax) || 0,
        due_date: dueDate,
        status,
        notes: notes.trim(),
      });
      notify("success", "Platform invoice generated.");
      setCreateOpen(false);
      await onRefresh();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Invoice creation failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#17201c]">Platform Subscription Invoices</h2>
          <p className="text-xs text-[#536058]">Generate billing invoices and printable payment receipts.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTenantId(businesses[0]?.id ?? "");
            setCreateOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          Generate Invoice
        </button>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
              <th className="px-4 py-3">Invoice No</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eff1ec]">
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-[#f9faf8]">
                <td className="px-4 py-3 font-mono font-bold text-xs">{inv.invoice_no}</td>
                <td className="px-4 py-3">
                  <div className="font-bold text-[#17201c]">{inv.tenant_name}</div>
                  <div className="text-xs text-[#76827a]">{inv.tenant_email}</div>
                </td>
                <td className="px-4 py-3 text-xs">{inv.plan_name}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">
                  {formatTaka(inv.total_amount, lang)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-xs">
                  {inv.due_amount > 0 ? (
                    <span className="font-bold text-[#b42318]">{formatTaka(inv.due_amount, lang)}</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={INV_TONES[inv.status]}>{inv.status}</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => setViewInv(inv)}
                    className="btn-secondary !min-h-[34px] !py-1 !px-2.5 !text-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Generate Platform Invoice" size="md">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="field-label">Business *</label>
            <select className="field-input" value={tenantId} onChange={(e) => setTenantId(e.target.value)} required>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.business_name} ({b.email})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Plan / Description *</label>
            <input className="field-input" value={planName} onChange={(e) => setPlanName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="field-label">Subtotal</label>
              <input type="number" min="0" className="field-input tabular-nums" value={subtotal} onChange={(e) => setSubtotal(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Discount</label>
              <input type="number" min="0" className="field-input tabular-nums" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Tax</label>
              <input type="number" min="0" className="field-input tabular-nums" value={tax} onChange={(e) => setTax(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Due Date</label>
              <input type="date" className="field-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Status</label>
              <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value as PlatformInvoiceStatus)}>
                <option value="unpaid">Unpaid</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Notes</label>
            <textarea className="field-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">Create Invoice</button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice / Payment Receipt Modal */}
      <Modal
        open={Boolean(viewInv)}
        onClose={() => setViewInv(null)}
        title={viewInv ? `Invoice ${viewInv.invoice_no}` : ""}
        size="md"
      >
        {viewInv && (
          <div className="space-y-4">
            <div className="print-sheet bg-white border border-[#e3e6de] rounded-xl p-5 space-y-4 text-sm">
              <div className="flex items-start justify-between border-b border-[#e3e6de] pb-3">
                <div>
                  <div className="text-lg font-extrabold text-[#17201c]">
                    {platformSettings.platform_name}
                  </div>
                  <div className="text-xs text-[#536058]">
                    {platformSettings.platform_tagline}
                  </div>
                  <div className="text-xs text-[#76827a] mt-1">
                    {platformSettings.support_email}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-xs">{viewInv.invoice_no}</div>
                  <div className="text-xs text-[#76827a]">
                    Issued: {viewInv.issued_at.slice(0, 10)}
                  </div>
                  <div className="mt-1">
                    <Badge tone={INV_TONES[viewInv.status]}>{viewInv.status.toUpperCase()}</Badge>
                  </div>
                </div>
              </div>

              <div className="text-xs space-y-0.5">
                <div className="text-[#76827a]">Billed To</div>
                <div className="font-bold text-sm text-[#17201c]">{viewInv.tenant_name}</div>
                <div className="text-[#536058]">{viewInv.tenant_email}</div>
              </div>

              <div className="border-t border-b border-[#e3e6de] py-3 space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-[#17201c]">
                  <span>{viewInv.plan_name}</span>
                  <span className="tabular-nums">{formatTaka(viewInv.subtotal, lang)}</span>
                </div>
                {viewInv.discount > 0 && (
                  <div className="flex justify-between text-[#536058]">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatTaka(viewInv.discount, lang)}</span>
                  </div>
                )}
                {viewInv.tax > 0 && (
                  <div className="flex justify-between text-[#536058]">
                    <span>Tax</span>
                    <span className="tabular-nums">{formatTaka(viewInv.tax, lang)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-base font-extrabold text-[#17201c]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatTaka(viewInv.total_amount, lang)}</span>
                </div>
                <div className="flex justify-between text-[#0c5540]">
                  <span>Paid</span>
                  <span className="tabular-nums">{formatTaka(viewInv.paid_amount, lang)}</span>
                </div>
                {viewInv.due_amount > 0 && (
                  <div className="flex justify-between text-[#b42318] font-bold">
                    <span>Due</span>
                    <span className="tabular-nums">{formatTaka(viewInv.due_amount, lang)}</span>
                  </div>
                )}
              </div>
              {viewInv.notes && (
                <div className="text-xs text-[#536058] bg-[#f6f7f4] rounded-lg p-2.5">
                  {viewInv.notes}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
