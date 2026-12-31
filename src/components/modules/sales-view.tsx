"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  ReceiptText,
  MessageCircle,
  Trash2,
  Pencil,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { InvoiceModal } from "@/components/invoices/invoice-modal";
import { formatDateShort, formatNumber, formatTaka, todayISO } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, t } from "@/lib/i18n";
import { getFirstZodError, saleSchema } from "@/lib/validation";
import type { LineItemInput, PaymentMethod, Sale } from "@/lib/types";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

export function SalesView() {
  const { lang, products, sales, addSale, editSalePayment, removeSale, notify } = useApp();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [invoiceTarget, setInvoiceTarget] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);
  const [editPaymentTarget, setEditPaymentTarget] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [payNotes, setPayNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // New Sale form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [saleDate, setSaleDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [discount, setDiscount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemInput[]>([]);
  const [selectedProdId, setSelectedProdId] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== "all" && s.payment_status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.invoice_no.toLowerCase().includes(q) ||
        s.customer_name.toLowerCase().includes(q) ||
        s.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [sales, search, statusFilter]);

  const summary = useMemo(() => {
    const totalSales = sales.reduce((sum, s) => sum + s.total_amount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profit_total, 0);
    const totalDue = sales.reduce((sum, s) => sum + s.due_amount, 0);
    return { totalSales, totalProfit, totalDue };
  }, [sales]);

  const totals = useMemo(() => {
    const safeDiscount = Math.max(0, Number(discount) || 0);
    const safeDelivery = Math.max(0, Number(deliveryCharge) || 0);
    const subtotal = items.reduce(
      (sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0),
      0
    );
    const costTotal = items.reduce(
      (sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.cost_price) || 0),
      0
    );
    const grandTotal = Math.max(0, subtotal - safeDiscount + safeDelivery);
    const profit = subtotal - safeDiscount - costTotal;
    const paid =
      paidAmount === ""
        ? grandTotal
        : Math.min(grandTotal, Math.max(0, Number(paidAmount) || 0));
    const due = Math.max(0, grandTotal - paid);
    return { subtotal, costTotal, grandTotal, profit, paid, due };
  }, [items, discount, deliveryCharge, paidAmount]);

  const openNewSale = () => {
    setCustomerName("");
    setCustomerPhone("");
    setSaleDate(todayISO());
    setPaymentMethod("cash");
    setDiscount(0);
    setDeliveryCharge(0);
    setPaidAmount("");
    setNotes("");
    setItems([]);
    setSelectedProdId(products[0]?.id ?? "");
    setCreateOpen(true);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      queueMicrotask(() => {
        setSelectedProdId((prev) => prev || products[0]?.id || "");
        setCreateOpen(true);
      });
    }
  }, [products]);

  const addSelectedProduct = () => {
    const prod = products.find((p) => p.id === selectedProdId);
    if (!prod) {
      setItems((prev) => [
        ...prev,
        { product_id: null, product_name: "", quantity: 1, unit_price: 0, cost_price: 0 },
      ]);
      return;
    }
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id);
      if (idx !== -1) {
        return prev.map((it, i) => (i === idx ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [
        ...prev,
        {
          product_id: prod.id,
          product_name: prod.name,
          quantity: 1,
          unit_price: prod.selling_price,
          cost_price: prod.cost_price,
        },
      ];
    });
  };

  const updateItem = (idx: number, patch: Partial<LineItemInput>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = saleSchema.safeParse({
      customer_name: customerName.trim() || "Walk-in Customer",
      customer_phone: customerPhone.trim(),
      discount: Number(discount) || 0,
      delivery_charge: Number(deliveryCharge) || 0,
      paid_amount: totals.paid,
      payment_method: paymentMethod,
      notes: notes.trim(),
      sale_date: saleDate,
      items: items.map((i) => ({
        ...i,
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
        cost_price: Number(i.cost_price),
      })),
    });
    if (!parsed.success) {
      notify("error", getFirstZodError(parsed.error));
      return;
    }

    setSaving(true);
    try {
      const created = await addSale(parsed.data);
      setCreateOpen(false);
      setInvoiceTarget(created);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save sale");
    } finally {
      setSaving(false);
    }
  };

  const openEditPayment = (sale: Sale) => {
    setEditPaymentTarget(sale);
    setPayAmount(sale.paid_amount);
    setPayMethod(sale.payment_method);
    setPayNotes(sale.notes);
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPaymentTarget) return;
    setSaving(true);
    try {
      await editSalePayment(editPaymentTarget.id, {
        paid_amount: Number(payAmount) || 0,
        payment_method: payMethod,
        notes: payNotes,
        total_amount: editPaymentTarget.total_amount,
      });
      setEditPaymentTarget(null);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeSale(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
            {t(lang, "Sales & Invoices", "বিক্রয় ও ইনভয়েস")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Create invoices with auto stock deduction, profit calculation & WhatsApp share.",
              "স্বয়ংক্রিয় স্টক আপডেট, লাভের হিসাব ও হোয়াটসঅ্যাপ ইনভয়েস শেয়ার।"
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openNewSale}
          id="btn-new-sale"
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, "New Sale", "নতুন বিক্রয়")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Total Sales", "মোট বিক্রয়")}
          value={formatTaka(summary.totalSales, lang)}
          hint={`${formatNumber(sales.length, lang)} ${t(lang, "invoices", "টি ইনভয়েস")}`}
          tone="brand"
          icon={<ReceiptText className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Gross Profit", "মোট লাভ")}
          value={formatTaka(summary.totalProfit, lang)}
          tone="brand"
          icon={<ReceiptText className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Total Due", "মোট বাকি")}
          value={formatTaka(summary.totalDue, lang)}
          tone={summary.totalDue > 0 ? "warning" : "default"}
          icon={<ReceiptText className="w-4 h-4" />}
        />
      </div>

      <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, "Search invoice #, customer or phone...", "ইনভয়েস, ক্রেতা বা ফোন খুঁজুন...")}
            className="field-input !pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="field-input sm:w-44"
        >
          <option value="all">{t(lang, "All Status", "সকল স্ট্যাটাস")}</option>
          <option value="paid">{PAYMENT_STATUS_LABELS.paid[lang]}</option>
          <option value="partial">{PAYMENT_STATUS_LABELS.partial[lang]}</option>
          <option value="unpaid">{PAYMENT_STATUS_LABELS.unpaid[lang]}</option>
        </select>
      </div>

      <div className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="w-6 h-6" />}
            title={t(lang, "No sales found", "কোনো বিক্রয় পাওয়া যায়নি")}
            description={t(
              lang,
              "Create a new sale invoice to record revenue, calculate profit, and share via WhatsApp.",
              "নতুন ইনভয়েস তৈরি করে হোয়াটসঅ্যাপে পাঠান।"
            )}
            action={
              <button type="button" onClick={openNewSale} className="btn-primary">
                <Plus className="w-4 h-4" />
                {t(lang, "New Sale", "নতুন বিক্রয়")}
              </button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                    <th className="px-4 py-3">{t(lang, "Invoice", "ইনভয়েস")}</th>
                    <th className="px-4 py-3">{t(lang, "Customer", "ক্রেতা")}</th>
                    <th className="px-4 py-3">{t(lang, "Payment", "পেমেন্ট")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Total", "মোট")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Due", "বাকি")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Profit", "লাভ")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Actions", "অ্যাকশন")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-[#f9faf8]">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#17201c] tabular-nums">{s.invoice_no}</div>
                        <div className="text-xs text-[#76827a]">
                          {formatDateShort(s.sale_date, lang)} · {formatNumber(s.items.length, lang)}{" "}
                          {t(lang, "items", "টি পণ্য")}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#17201c]">{s.customer_name}</div>
                        <div className="text-xs text-[#76827a]">{s.customer_phone || "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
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
                          <span className="text-[11px] text-[#76827a]">
                            {PAYMENT_METHOD_LABELS[s.payment_method][lang]}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-[#17201c]">
                        {formatTaka(s.total_amount, lang)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#b42318]">
                        {s.due_amount > 0 ? formatTaka(s.due_amount, lang) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#0c5540]">
                        {formatTaka(s.profit_total, lang)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setInvoiceTarget(s)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#e9f4ef] text-[#0c5540] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#d8ede4] cursor-pointer"
                            title={t(lang, "WhatsApp / Print Invoice", "হোয়াটসঅ্যাপ / প্রিন্ট")}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WA</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPayment(s)}
                            className="p-1.5 rounded-lg text-[#536058] hover:bg-[#eff1ec] cursor-pointer"
                            aria-label="Update payment"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 rounded-lg text-[#b42318] hover:bg-[#fdecea] cursor-pointer"
                            aria-label="Delete sale"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#eff1ec]">
              {filtered.map((s) => (
                <div key={s.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#17201c] truncate">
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
                    <div className="text-right shrink-0">
                      <div className="font-bold text-sm tabular-nums text-[#17201c]">
                        {formatTaka(s.total_amount, lang)}
                      </div>
                      <div className="text-[11px] font-semibold text-[#0c5540] tabular-nums">
                        +{formatTaka(s.profit_total, lang)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-[#536058]">
                      {PAYMENT_METHOD_LABELS[s.payment_method][lang]}
                      {s.due_amount > 0 && (
                        <span className="text-[#b42318] font-semibold ml-2">
                          {t(lang, "Due", "বাকি")}: {formatTaka(s.due_amount, lang)}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInvoiceTarget(s)}
                        className="btn-whatsapp !py-1.5 !px-2.5 !text-xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPayment(s)}
                        className="btn-secondary !py-1.5 !px-2.5 !text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="p-1.5 rounded-lg border border-[#f5c2bd] text-[#b42318] bg-[#fdecea]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Create Sale Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t(lang, "Create New Sale Invoice", "নতুন বিক্রয় ইনভয়েস")}
        size="lg"
      >
        <form onSubmit={handleCreateSale} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label" htmlFor="sale-cname">
                {t(lang, "Customer Name", "ক্রেতার নাম")}
              </label>
              <input
                id="sale-cname"
                className="field-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t(lang, "Walk-in Customer", "সাধারণ ক্রেতা")}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sale-phone">
                {t(lang, "Phone (WhatsApp)", "মোবাইল (হোয়াটসঅ্যাপ)")}
              </label>
              <input
                id="sale-phone"
                className="field-input"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sale-date">
                {t(lang, "Sale Date", "তারিখ")}
              </label>
              <input
                id="sale-date"
                type="date"
                className="field-input"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Item Picker */}
          <div className="rounded-xl border border-[#e3e6de] bg-[#f9faf8] p-3 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedProdId}
                onChange={(e) => setSelectedProdId(e.target.value)}
                className="field-input flex-1"
                aria-label="Select product"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatTaka(p.selling_price, lang)} ({t(lang, "Stock", "স্টক")}: {p.stock_qty})
                  </option>
                ))}
                <option value="">+ {t(lang, "Custom Item", "কাস্টম পণ্য")}</option>
              </select>
              <button
                type="button"
                onClick={addSelectedProduct}
                id="btn-add-sale-item"
                className="btn-secondary shrink-0"
              >
                <Plus className="w-4 h-4" />
                {t(lang, "Add Item", "পণ্য যোগ")}
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-xs text-[#76827a] text-center py-3">
                {t(lang, "Add at least one item to calculate total & profit.", "মোট ও লাভ হিসাব করতে অন্তত একটি পণ্য যোগ করুন।")}
              </p>
            ) : (
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-white border border-[#e3e6de] rounded-lg p-2"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <input
                        className="field-input !py-1.5 !text-xs"
                        value={item.product_name}
                        onChange={(e) => updateItem(idx, { product_name: e.target.value })}
                        placeholder={t(lang, "Item name", "পণ্যের নাম")}
                        required
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="field-input !py-1.5 !text-xs tabular-nums"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                        title="Qty"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="field-input !py-1.5 !text-xs tabular-nums"
                        value={item.unit_price}
                        onChange={(e) => updateItem(idx, { unit_price: Number(e.target.value) })}
                        title="Rate"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-right text-xs font-bold tabular-nums text-[#17201c]">
                      {formatTaka(item.quantity * item.unit_price, lang)}
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1 text-[#b42318] hover:bg-[#fdecea] rounded cursor-pointer"
                        aria-label="Remove item"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pricing & Payment */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="field-label">{t(lang, "Discount (৳)", "ডিসকাউন্ট (৳)")}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Delivery (৳)", "ডেলিভারি (৳)")}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Paid Amount (৳)", "পরিশোধিত (৳)")}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder={String(totals.grandTotal)}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Method", "মাধ্যম")}</label>
              <select
                className="field-input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Real-time Calculation Summary */}
          <div className="rounded-xl bg-[#e9f4ef] border border-[#cde5db] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[#536058]">{t(lang, "Subtotal", "সাবটোটাল")}</div>
              <div className="text-sm font-bold text-[#17201c] tabular-nums">
                {formatTaka(totals.subtotal, lang)}
              </div>
            </div>
            <div>
              <div className="text-[#536058]">{t(lang, "Grand Total", "সর্বমোট")}</div>
              <div className="text-sm font-extrabold text-[#17201c] tabular-nums">
                {formatTaka(totals.grandTotal, lang)}
              </div>
            </div>
            <div>
              <div className="text-[#536058]">{t(lang, "Due", "বাকি")}</div>
              <div className="text-sm font-bold text-[#b42318] tabular-nums">
                {formatTaka(totals.due, lang)}
              </div>
            </div>
            <div>
              <div className="text-[#0c5540]">{t(lang, "Est. Profit", "আনুমানিক লাভ")}</div>
              <div className="text-sm font-extrabold text-[#0c5540] tabular-nums">
                {formatTaka(totals.profit, lang)}
              </div>
            </div>
          </div>

          <div>
            <label className="field-label">{t(lang, "Notes (Optional)", "নোট (ঐচ্ছিক)")}</label>
            <input
              className="field-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(lang, "Delivery note or reference...", "ডেলিভারি নোট বা রেফারেন্স...")}
            />
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={saving} id="btn-save-sale" className="btn-primary">
              {saving ? "..." : t(lang, "Save Invoice", "ইনভয়েস সেভ করুন")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Payment Modal */}
      <Modal
        open={Boolean(editPaymentTarget)}
        onClose={() => setEditPaymentTarget(null)}
        title={t(lang, "Update Payment", "পেমেন্ট আপডেট")}
        subtitle={editPaymentTarget?.invoice_no}
        size="sm"
      >
        <form onSubmit={handleUpdatePayment} className="space-y-3.5">
          <div className="rounded-lg bg-[#f6f7f4] px-3 py-2 text-xs flex justify-between">
            <span>{t(lang, "Invoice Total", "মোট বিল")}</span>
            <strong className="tabular-nums">
              {formatTaka(editPaymentTarget?.total_amount ?? 0, lang)}
            </strong>
          </div>
          <div>
            <label className="field-label">{t(lang, "Paid Amount (৳)", "পরিশোধিত টাকা (৳)")}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              max={editPaymentTarget?.total_amount ?? undefined}
              className="field-input tabular-nums"
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="field-label">{t(lang, "Payment Method", "পেমেন্ট মাধ্যম")}</label>
            <select
              className="field-input"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m][lang]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">{t(lang, "Notes", "নোট")}</label>
            <input
              className="field-input"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditPaymentTarget(null)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "..." : t(lang, "Save", "সেভ")}
            </button>
          </div>
        </form>
      </Modal>

      <InvoiceModal
        open={Boolean(invoiceTarget)}
        onClose={() => setInvoiceTarget(null)}
        sale={invoiceTarget}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t(lang, "Delete Sale Invoice?", "ইনভয়েস মুছে ফেলবেন?")}
        description={t(
          lang,
          `Deleting ${deleteTarget?.invoice_no ?? ""} will also restore product stock.`,
          `${deleteTarget?.invoice_no ?? ""} মুছে ফেললে পণ্যের স্টক স্বয়ংক্রিয়ভাবে ফিরে আসবে।`
        )}
        confirmLabel={t(lang, "Delete", "মুছে ফেলুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={deleting}
      />
    </div>
  );
}
