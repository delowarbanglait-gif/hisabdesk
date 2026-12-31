"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  ShoppingBag,
  MessageCircle,
  ArrowRightLeft,
  Pencil,
  Trash2,
  X,
  Phone,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { InvoiceModal } from "@/components/invoices/invoice-modal";
import { formatDateShort, formatNumber, formatTaka, todayISO } from "@/lib/format";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";
import { getFirstZodError, orderSchema } from "@/lib/validation";
import type { LineItemInput, Order, OrderStatus, PaymentMethod, Sale } from "@/lib/types";

const STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

function statusTone(status: OrderStatus) {
  if (status === "delivered") return "success";
  if (status === "cancelled") return "danger";
  if (status === "shipped" || status === "processing") return "info";
  return "warning";
}

export function OrdersView() {
  const {
    lang,
    products,
    orders,
    addOrder,
    editOrder,
    changeOrderStatus,
    convertOrderToSale,
    removeOrder,
    notify,
  } = useApp();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [convertedSale, setConvertedSale] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Order form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [orderDate, setOrderDate] = useState(todayISO());
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [discount, setDiscount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(60);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemInput[]>([]);
  const [selectedProdId, setSelectedProdId] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      queueMicrotask(() => {
        setSelectedProdId((prev) => prev || products[0]?.id || "");
        setModalOpen(true);
      });
    }
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.order_no.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.delivery_address.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const summary = useMemo(() => {
    const activeCount = orders.filter(
      (o) => o.status !== "delivered" && o.status !== "cancelled"
    ).length;
    const deliveredCount = orders.filter((o) => o.status === "delivered").length;
    const codPending = orders
      .filter((o) => o.status !== "delivered" && o.status !== "cancelled")
      .reduce((s, o) => s + o.due_amount, 0);
    return { activeCount, deliveredCount, codPending };
  }, [orders]);

  const totals = useMemo(() => {
    const safeDiscount = Math.max(0, Number(discount) || 0);
    const safeDelivery = Math.max(0, Number(deliveryCharge) || 0);
    const safeAdvance = Math.max(0, Number(advancePaid) || 0);
    const subtotal = items.reduce(
      (s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0),
      0
    );
    const total = Math.max(0, subtotal - safeDiscount + safeDelivery);
    const due = Math.max(0, total - Math.min(total, safeAdvance));
    return { subtotal, total, due };
  }, [items, discount, deliveryCharge, advancePaid]);

  const openCreate = () => {
    setEditing(null);
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryAddress("");
    setOrderDate(todayISO());
    setStatus("pending");
    setPaymentMethod("cash");
    setDiscount(0);
    setDeliveryCharge(60);
    setAdvancePaid(0);
    setNotes("");
    setItems([]);
    setSelectedProdId(products[0]?.id ?? "");
    setModalOpen(true);
  };

  const openEdit = (o: Order) => {
    setEditing(o);
    setCustomerName(o.customer_name);
    setCustomerPhone(o.customer_phone);
    setDeliveryAddress(o.delivery_address);
    setOrderDate(o.order_date);
    setStatus(o.status);
    setPaymentMethod(o.payment_method);
    setDiscount(o.discount);
    setDeliveryCharge(o.delivery_charge);
    setAdvancePaid(o.advance_paid);
    setNotes(o.notes);
    setItems(
      o.items.map((it) => ({
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        cost_price: it.cost_price,
      }))
    );
    setSelectedProdId(products[0]?.id ?? "");
    setModalOpen(true);
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = orderSchema.safeParse({
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      delivery_address: deliveryAddress.trim(),
      discount: Number(discount) || 0,
      delivery_charge: Number(deliveryCharge) || 0,
      advance_paid: Number(advancePaid) || 0,
      status,
      payment_method: paymentMethod,
      notes: notes.trim(),
      order_date: orderDate,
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
      if (editing) {
        await editOrder(editing.id, parsed.data);
      } else {
        const created = await addOrder(parsed.data);
        setInvoiceOrder(created);
      }
      setModalOpen(false);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save order");
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async (order: Order) => {
    setConvertingId(order.id);
    try {
      const sale = await convertOrderToSale(order);
      setConvertedSale(sale);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to convert order");
    } finally {
      setConvertingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeOrder(deleteTarget.id);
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
            {t(lang, "Custom Gift Orders", "কাস্টম গিফট অর্ডার")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Manage custom gift orders, delivery notes, COD tracking & one-click conversion to sales.",
              "কাস্টম গিফট অর্ডার, ডেলিভারি নোট, COD ট্র্যাকিং ও এক ক্লিকে বিক্রয়ে রূপান্তর।"
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          id="btn-new-order"
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, "New Order", "নতুন অর্ডার")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Active Orders", "চলমান অর্ডার")}
          value={formatNumber(summary.activeCount, lang)}
          tone="warning"
          icon={<ShoppingBag className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Delivered", "ডেলিভারি সম্পন্ন")}
          value={formatNumber(summary.deliveredCount, lang)}
          tone="brand"
          icon={<ShoppingBag className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Pending COD", "বাকি COD")}
          value={formatTaka(summary.codPending, lang)}
          icon={<ShoppingBag className="w-4 h-4" />}
        />
      </div>

      <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, "Search order #, customer, phone or address...", "অর্ডার, ক্রেতা বা ঠিকানা খুঁজুন...")}
            className="field-input !pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="field-input sm:w-44"
        >
          <option value="all">{t(lang, "All Status", "সকল স্ট্যাটাস")}</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_LABELS[st][lang]}
            </option>
          ))}
        </select>
      </div>

      <div className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="w-6 h-6" />}
            title={t(lang, "No orders found", "কোনো অর্ডার পাওয়া যায়নি")}
            description={t(
              lang,
              "Create customer delivery orders and convert them to sales invoices when delivered.",
              "ক্রেতার অর্ডার তৈরি করুন এবং ডেলিভারির পর এক ক্লিকে ইনভয়েসে রূপান্তর করুন।"
            )}
            action={
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="w-4 h-4" />
                {t(lang, "New Order", "নতুন অর্ডার")}
              </button>
            }
          />
        ) : (
          <div className="divide-y divide-[#eff1ec]">
            {filtered.map((o) => (
              <div
                key={o.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#f9faf8] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#17201c] tabular-nums">
                      {o.order_no}
                    </span>
                    <span className="text-sm font-semibold text-[#17201c]">
                      {o.customer_name}
                    </span>
                    <Badge tone={statusTone(o.status)}>
                      {ORDER_STATUS_LABELS[o.status][lang]}
                    </Badge>
                    {o.converted_sale_id && (
                      <Badge tone="success">{t(lang, "Invoiced", "ইনভয়েসড")}</Badge>
                    )}
                  </div>
                  <div className="text-xs text-[#536058] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>{formatDateShort(o.order_date, lang)}</span>
                    {o.customer_phone && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3 h-3 text-[#76827a] shrink-0" />
                        {o.customer_phone}
                      </span>
                    )}
                    {o.delivery_address && <span className="truncate max-w-md">{o.delivery_address}</span>}
                  </div>
                  <div className="text-xs text-[#76827a]">
                    {o.items.map((it) => `${it.product_name} × ${it.quantity}`).join(", ")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                  <div className="text-left lg:text-right tabular-nums">
                    <div className="text-sm font-extrabold text-[#17201c]">
                      {formatTaka(o.total_amount, lang)}
                    </div>
                    <div className="text-[11px] text-[#536058]">
                      {o.due_amount > 0
                        ? `COD: ${formatTaka(o.due_amount, lang)}`
                        : t(lang, "Prepaid", "অগ্রিম পরিশোধিত")}
                    </div>
                  </div>

                  <select
                    value={o.status}
                    onChange={(e) =>
                      void changeOrderStatus(o.id, e.target.value as OrderStatus)
                    }
                    className="field-input !w-auto !py-2 font-semibold"
                    aria-label="Change order status"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st][lang]}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5">
                    {!o.converted_sale_id && o.status !== "cancelled" && (
                      <button
                        type="button"
                        disabled={convertingId === o.id}
                        onClick={() => void handleConvert(o)}
                        className="btn-primary !py-1.5 !px-2.5 !text-xs"
                        title={t(lang, "Convert to Sale Invoice", "বিক্রয় ইনভয়েসে রূপান্তর")}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>{t(lang, "To Sale", "বিক্রয়")}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(o)}
                      className="btn-whatsapp !py-1.5 !px-2.5 !text-xs"
                      aria-label="Share order on WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(o)}
                      className="btn-secondary !py-1.5 !px-2 !text-xs"
                      aria-label="Edit order"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(o)}
                      className="p-1.5 rounded-lg border border-[#f5c2bd] text-[#b42318] bg-[#fdecea] cursor-pointer"
                      aria-label="Delete order"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? t(lang, `Edit Order ${editing.order_no}`, `অর্ডার আপডেট`)
            : t(lang, "Create New Order", "নতুন অর্ডার তৈরি করুন")
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">{t(lang, "Customer Name", "ক্রেতার নাম")} *</label>
              <input
                id="ord-cname"
                className="field-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Phone", "মোবাইল")}</label>
              <input
                id="ord-phone"
                className="field-input"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Order Date", "তারিখ")}</label>
              <input
                type="date"
                className="field-input"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="field-label">{t(lang, "Delivery Address", "ডেলিভারি ঠিকানা")}</label>
            <input
              id="ord-addr"
              className="field-input"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder={t(lang, "House, Road, Area, District", "বাড়ি, রোড, এলাকা, জেলা")}
            />
          </div>

          {/* Items */}
          <div className="rounded-xl border border-[#e3e6de] bg-[#f9faf8] p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedProdId}
                onChange={(e) => setSelectedProdId(e.target.value)}
                className="field-input flex-1"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatTaka(p.selling_price, lang)}
                  </option>
                ))}
                <option value="">+ {t(lang, "Custom Item", "কাস্টম পণ্য")}</option>
              </select>
              <button
                type="button"
                onClick={addSelectedProduct}
                className="btn-secondary shrink-0"
              >
                <Plus className="w-4 h-4" />
                {t(lang, "Add Item", "পণ্য যোগ")}
              </button>
            </div>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-white border border-[#e3e6de] rounded-lg p-2"
              >
                <div className="col-span-12 sm:col-span-5">
                  <input
                    className="field-input !py-2"
                    value={item.product_name}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, product_name: e.target.value } : it
                        )
                      )
                    }
                    required
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="field-input !py-2 tabular-nums"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, quantity: Number(e.target.value) } : it
                        )
                      )
                    }
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="field-input !py-2 tabular-nums"
                    value={item.unit_price}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, unit_price: Number(e.target.value) } : it
                        )
                      )
                    }
                  />
                </div>
                <div className="col-span-3 sm:col-span-2 text-right text-xs font-bold tabular-nums">
                  {formatTaka(item.quantity * item.unit_price, lang)}
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-[#b42318] rounded hover:bg-[#fdecea] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="field-label">{t(lang, "Discount (৳)", "ডিসকাউন্ট (৳)")}</label>
              <input
                type="number"
                min="0"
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
                className="field-input tabular-nums"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Advance (৳)", "অগ্রিম (৳)")}</label>
              <input
                type="number"
                min="0"
                className="field-input tabular-nums"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, "Status", "স্ট্যাটাস")}</label>
              <select
                className="field-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">{t(lang, "Payment Method", "মাধ্যম")}</label>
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
            <div>
              <label className="field-label">{t(lang, "Notes", "নোট")}</label>
              <input
                className="field-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#e9f4ef] border border-[#cde5db] px-4 py-2.5 flex flex-wrap justify-between gap-2 text-xs">
            <span>
              {t(lang, "Total:", "সর্বমোট:")}{" "}
              <strong className="text-sm tabular-nums">{formatTaka(totals.total, lang)}</strong>
            </span>
            <span className="text-[#b42318]">
              {t(lang, "COD / Due:", "বাকি / COD:")}{" "}
              <strong className="text-sm tabular-nums">{formatTaka(totals.due, lang)}</strong>
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={saving} id="btn-save-order" className="btn-primary">
              {saving ? "..." : t(lang, "Save Order", "অর্ডার সেভ করুন")}
            </button>
          </div>
        </form>
      </Modal>

      <InvoiceModal
        open={Boolean(invoiceOrder || convertedSale)}
        onClose={() => {
          setInvoiceOrder(null);
          setConvertedSale(null);
        }}
        order={invoiceOrder}
        sale={convertedSale}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t(lang, "Delete Order?", "অর্ডার মুছে ফেলবেন?")}
        description={t(
          lang,
          `Permanently delete order ${deleteTarget?.order_no ?? ""}?`,
          `অর্ডার ${deleteTarget?.order_no ?? ""} স্থায়ীভাবে মুছে ফেলতে চান?`
        )}
        confirmLabel={t(lang, "Delete", "মুছে ফেলুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={deleting}
      />
    </div>
  );
}
