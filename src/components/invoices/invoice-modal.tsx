"use client";

import React, { useMemo, useState } from "react";
import { MessageCircle, Printer, Copy, Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useApp } from "@/components/providers/app-provider";
import type { Language, Order, Sale } from "@/lib/types";
import {
  buildOrderWhatsAppText,
  buildSaleWhatsAppText,
  buildWhatsAppUrl,
  formatDateShort,
  formatNumber,
  formatTaka,
} from "@/lib/format";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  sale?: Sale | null;
  order?: Order | null;
}

export function InvoiceModal({ open, onClose, sale, order }: InvoiceModalProps) {
  const { profile, lang, notify } = useApp();
  const [receiptLang, setReceiptLang] = useState<Language>(lang);
  const [copied, setCopied] = useState(false);

  const messageText = useMemo(() => {
    if (sale) return buildSaleWhatsAppText(sale, profile, receiptLang);
    if (order) return buildOrderWhatsAppText(order, profile, receiptLang);
    return "";
  }, [sale, order, profile, receiptLang]);

  if (!sale && !order) return null;

  const targetPhone = sale?.customer_phone || order?.customer_phone || "";
  const whatsappUrl = buildWhatsAppUrl(targetPhone, messageText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      notify(
        "success",
        t(lang, "Invoice text copied!", "ইনভয়েস টেক্সট কপি হয়েছে!")
      );
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("error", t(lang, "Could not copy text", "কপি করা যায়নি"));
    }
  };

  const docNo = sale ? sale.invoice_no : order!.order_no;
  const docDate = sale ? sale.sale_date : order!.order_date;
  const customerName = sale ? sale.customer_name : order!.customer_name;
  const items = sale ? sale.items : order!.items;
  const subtotal = sale ? sale.subtotal : order!.subtotal;
  const discount = sale ? sale.discount : order!.discount;
  const delivery = sale ? sale.delivery_charge : order!.delivery_charge;
  const total = sale ? sale.total_amount : order!.total_amount;
  const paid = sale ? sale.paid_amount : order!.advance_paid;
  const due = sale ? sale.due_amount : order!.due_amount;
  const method = sale ? sale.payment_method : order!.payment_method;
  const notes = sale ? sale.notes : order!.notes;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        sale
          ? t(lang, `Invoice ${sale.invoice_no}`, `ইনভয়েস ${sale.invoice_no}`)
          : t(lang, `Order ${order!.order_no}`, `অর্ডার ${order!.order_no}`)
      }
      size="md"
    >
      {/* Receipt Language Switch */}
      <div className="flex items-center justify-between gap-2 mb-3 no-print">
        <span className="text-xs font-semibold text-[#536058]">
          {t(lang, "Invoice Language", "ইনভয়েসের ভাষা")}
        </span>
        <div className="inline-flex rounded-lg border border-[#e3e6de] p-0.5 bg-[#f6f7f4]">
          {(["en", "bn"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setReceiptLang(code)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                receiptLang === code
                  ? "bg-white text-[#0f6a4f] shadow-xs"
                  : "text-[#536058]"
              }`}
            >
              {code === "en" ? "English" : "বাংলা"}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Invoice Preview */}
      <div className="print-invoice-area rounded-xl border border-[#e3e6de] bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#cdd3c7] pb-3.5">
          <div>
            <h3 className="text-lg font-extrabold text-[#17201c]">
              {profile.business_name || "HisabDesk Store"}
            </h3>
            {profile.address && (
              <p className="text-xs text-[#536058] mt-0.5">{profile.address}</p>
            )}
            {profile.phone && (
              <p className="text-xs text-[#536058]">📞 {profile.phone}</p>
            )}
          </div>
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0f6a4f]">
              {sale
                ? t(receiptLang, "Sales Invoice", "বিক্রয় ইনভয়েস")
                : t(receiptLang, "Order Receipt", "অর্ডার রসিদ")}
            </div>
            <div className="font-bold text-sm text-[#17201c] tabular-nums mt-0.5">
              {docNo}
            </div>
            <div className="text-xs text-[#536058]">
              {formatDateShort(docDate, receiptLang)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-[#76827a] font-medium">
              {t(receiptLang, "Bill To", "ক্রেতা")}
            </div>
            <div className="font-bold text-[#17201c] mt-0.5">{customerName}</div>
            {targetPhone && <div className="text-[#536058]">{targetPhone}</div>}
            {order?.delivery_address && (
              <div className="text-[#536058] mt-0.5">{order.delivery_address}</div>
            )}
          </div>
          <div className="text-right">
            <div className="text-[#76827a] font-medium">
              {sale
                ? t(receiptLang, "Payment Method", "পেমেন্ট মাধ্যম")
                : t(receiptLang, "Order Status", "অর্ডার স্ট্যাটাস")}
            </div>
            <div className="font-bold text-[#17201c] mt-0.5">
              {sale
                ? PAYMENT_METHOD_LABELS[method][receiptLang]
                : ORDER_STATUS_LABELS[order!.status][receiptLang]}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-y border-[#e3e6de] text-[#536058]">
                <th className="py-2 text-left font-semibold">
                  {t(receiptLang, "Item", "পণ্য")}
                </th>
                <th className="py-2 text-right font-semibold">
                  {t(receiptLang, "Qty", "পরিমাণ")}
                </th>
                <th className="py-2 text-right font-semibold">
                  {t(receiptLang, "Rate", "দর")}
                </th>
                <th className="py-2 text-right font-semibold">
                  {t(receiptLang, "Total", "মোট")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff1ec]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-2 font-medium text-[#17201c]">
                    {item.product_name}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-[#536058]">
                    {formatNumber(item.quantity, receiptLang)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-[#536058]">
                    {formatTaka(item.unit_price, receiptLang)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-[#17201c]">
                    {formatTaka(item.line_total, receiptLang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-dashed border-[#cdd3c7] pt-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-[#536058]">
            <span>{t(receiptLang, "Subtotal", "সাবটোটাল")}</span>
            <span className="tabular-nums font-medium">{formatTaka(subtotal, receiptLang)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-[#536058]">
              <span>{t(receiptLang, "Discount", "ডিসকাউন্ট")}</span>
              <span className="tabular-nums">-{formatTaka(discount, receiptLang)}</span>
            </div>
          )}
          {delivery > 0 && (
            <div className="flex justify-between text-[#536058]">
              <span>{t(receiptLang, "Delivery Charge", "ডেলিভারি চার্জ")}</span>
              <span className="tabular-nums">{formatTaka(delivery, receiptLang)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-extrabold text-[#17201c] pt-1.5 border-t border-[#e3e6de]">
            <span>{t(receiptLang, "Grand Total", "সর্বমোট")}</span>
            <span className="tabular-nums">{formatTaka(total, receiptLang)}</span>
          </div>
          <div className="flex justify-between text-[#0c5540] font-semibold">
            <span>
              {sale
                ? t(receiptLang, "Paid", "পরিশোধিত")
                : t(receiptLang, "Advance Paid", "অগ্রিম")}
            </span>
            <span className="tabular-nums">{formatTaka(paid, receiptLang)}</span>
          </div>
          {due > 0 && (
            <div className="flex justify-between text-[#b42318] font-bold">
              <span>{sale ? t(receiptLang, "Due", "বাকি") : t(receiptLang, "COD / Due", "বাকি / COD")}</span>
              <span className="tabular-nums">{formatTaka(due, receiptLang)}</span>
            </div>
          )}
        </div>

        {notes && (
          <div className="text-[11px] text-[#536058] bg-[#f6f7f4] rounded-lg px-3 py-2">
            <span className="font-semibold">{t(receiptLang, "Note:", "নোট:")}</span> {notes}
          </div>
        )}

        <div className="text-center text-[11px] text-[#76827a] pt-1">
          {t(receiptLang, "Thank you for your business!", "আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!")}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          id="btn-share-whatsapp"
          className="btn-whatsapp sm:col-span-2"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{t(lang, "Share on WhatsApp", "হোয়াটসঅ্যাপে পাঠান")}</span>
        </a>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="btn-secondary !px-2.5"
            title={t(lang, "Copy text", "কপি করুন")}
          >
            {copied ? <Check className="w-4 h-4 text-[#0f6a4f]" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary !px-2.5"
            title={t(lang, "Print", "প্রিন্ট করুন")}
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>
    </Modal>
  );
}
