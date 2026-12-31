"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MessageCircle,
  Printer,
  Copy,
  Check,
  Download,
  Phone,
  Mail,
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useApp } from "@/components/providers/app-provider";
import type { Language, Order, PaperSize, Sale } from "@/lib/types";
import {
  buildOrderWhatsAppText,
  buildSaleWhatsAppText,
  buildWhatsAppUrl,
  formatDateShort,
  formatNumber,
  formatTaka,
} from "@/lib/format";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";
import {
  renderInvoiceImage,
  type PreparedInvoiceImage,
} from "@/lib/invoice-image";

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  sale?: Sale | null;
  order?: Order | null;
  autoPrint?: boolean;
}

const PAPER_SIZES: { id: PaperSize; label: string; hintEn: string; hintBn: string }[] = [
  { id: "a6", label: "A6", hintEn: "1/4 A4 (Default)", hintBn: "A4 এর ১/৪ ভাগ" },
  { id: "a4", label: "A4", hintEn: "Full page", hintBn: "পূর্ণ পেজ" },
  { id: "80mm", label: "80mm", hintEn: "Thermal slip", hintBn: "থার্মাল স্লিপ" },
];

const PRINT_PAGE_STYLE_ID = "hisabdesk-print-page-style";

function applyPrintPageSize(size: PaperSize) {
  if (typeof document === "undefined") return;
  let styleEl = document.getElementById(PRINT_PAGE_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = PRINT_PAGE_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  if (size === "a4") {
    styleEl.textContent = `@media print { @page { size: A4 portrait; margin: 12mm; } }`;
  } else if (size === "80mm") {
    styleEl.textContent = `@media print { @page { size: 80mm auto; margin: 3mm; } }`;
  } else {
    // A6 = quarter of A4 (105mm x 148mm)
    styleEl.textContent = `@media print { @page { size: 105mm 148mm; margin: 5mm; } }`;
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function InvoiceModal({
  open,
  onClose,
  sale,
  order,
  autoPrint = false,
}: InvoiceModalProps) {
  const { profile, lang, notify } = useApp();
  const docKey = open && (sale || order) ? (sale ? `sale:${sale.id}` : `order:${order!.id}`) : null;
  const [receiptLangOverride, setReceiptLangOverride] = useState<{
    docKey: string;
    value: Language;
  } | null>(null);
  const [paperSizeOverride, setPaperSizeOverride] = useState<{
    docKey: string;
    value: PaperSize;
  } | null>(null);
  const receiptLang: Language =
    docKey && receiptLangOverride?.docKey === docKey ? receiptLangOverride.value : lang;
  const paperSize: PaperSize =
    docKey && paperSizeOverride?.docKey === docKey
      ? paperSizeOverride.value
      : profile.default_paper_size || "a6";
  const setReceiptLang = (value: Language) => {
    if (docKey) setReceiptLangOverride({ docKey, value });
  };
  const setPaperSize = (value: PaperSize) => {
    if (docKey) setPaperSizeOverride({ docKey, value });
  };

  const [copied, setCopied] = useState(false);
  const [manualPreparing, setManualPreparing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const preparedRef = useRef<PreparedInvoiceImage | null>(null);
  const [imageStatus, setImageStatus] = useState<{
    key: string;
    state: "ready" | "error";
  } | null>(null);
  const autoPrintedDocRef = useRef<string | null>(null);

  const renderKey = docKey
    ? `${docKey}|${receiptLang}|${paperSize}|${profile.logo_url}|${profile.business_name}|${profile.address}|${profile.phone}|${profile.email}|${profile.footer_note}`
    : null;
  const preparedReady = renderKey !== null && imageStatus?.key === renderKey && imageStatus.state === "ready";
  const preparingImage =
    manualPreparing || (renderKey !== null && imageStatus?.key !== renderKey);

  const messageText = useMemo(() => {
    if (sale) return buildSaleWhatsAppText(sale, profile, receiptLang);
    if (order) return buildOrderWhatsAppText(order, profile, receiptLang);
    return "";
  }, [sale, order, profile, receiptLang]);

  // Pre-generate the crisp white-background invoice PNG BEFORE the user taps WhatsApp
  useEffect(() => {
    if (!open || (!sale && !order) || !renderKey) {
      preparedRef.current = null;
      return;
    }

    let cancelled = false;

    renderInvoiceImage({
      sale,
      order,
      profile,
      lang: receiptLang,
      paperSize,
    })
      .then((img) => {
        if (cancelled) return;
        preparedRef.current = img;
        setImageStatus({ key: renderKey, state: "ready" });
      })
      .catch(() => {
        if (cancelled) return;
        preparedRef.current = null;
        setImageStatus({ key: renderKey, state: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [open, sale, order, profile, receiptLang, paperSize, renderKey]);

  // Sync @page print rule whenever paper size changes
  useEffect(() => {
    if (!open) return;
    applyPrintPageSize(paperSize);
  }, [open, paperSize]);

  const handlePrint = useCallback(() => {
    applyPrintPageSize(paperSize);
    window.print();
  }, [paperSize]);

  // Support one-tap "Save & Print" from POS
  useEffect(() => {
    if (!open || !autoPrint || (!sale && !order)) {
      autoPrintedDocRef.current = null;
      return;
    }
    const id = sale ? sale.id : order!.id;
    if (autoPrintedDocRef.current === id) return;
    autoPrintedDocRef.current = id;
    const timer = window.setTimeout(() => {
      applyPrintPageSize(paperSize);
      window.print();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [open, autoPrint, sale, order, paperSize]);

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

  const handleDownloadImage = async () => {
    let img = preparedRef.current;
    if (!img) {
      setManualPreparing(true);
      try {
        img = await renderInvoiceImage({
          sale,
          order,
          profile,
          lang: receiptLang,
          paperSize,
        });
        preparedRef.current = img;
        if (renderKey) setImageStatus({ key: renderKey, state: "ready" });
      } catch {
        notify("error", t(lang, "Could not generate image", "ছবি তৈরি করা যায়নি"));
        return;
      } finally {
        setManualPreparing(false);
      }
    }
    triggerBlobDownload(img.blob, img.filename);
    notify("success", t(lang, "Invoice image downloaded", "ইনভয়েস ছবি ডাউনলোড হয়েছে"));
  };

  const handleSendWhatsApp = () => {
    const img = preparedRef.current;

    // 1. If image is prepared & browser supports Web Share API with files (Android / iPhone),
    // invoke navigator.share synchronously inside the tap gesture so iOS Safari accepts it.
    if (
      img &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [img.file] })
    ) {
      setSharing(true);
      navigator
        .share({
          files: [img.file],
          title: sale ? sale.invoice_no : order!.order_no,
          text: messageText,
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          // Fallback if share fails unexpectedly
          triggerBlobDownload(img.blob, img.filename);
          const link = document.createElement("a");
          link.href = whatsappUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        })
        .finally(() => {
          setSharing(false);
        });
      return;
    }

    // 2. Fallback: download the prepared image (or generate on the fly) & open WhatsApp chat
    if (img) {
      triggerBlobDownload(img.blob, img.filename);
      notify(
        "success",
        t(
          lang,
          "Invoice image downloaded. Attach it in WhatsApp.",
          "ইনভয়েস ছবি ডাউনলোড হয়েছে। হোয়াটসঅ্যাপে সংযুক্ত করুন।"
        )
      );
      const link = document.createElement("a");
      link.href = whatsappUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // If user tapped before pre-render completed, generate then download + open WhatsApp
    setSharing(true);
    renderInvoiceImage({
      sale,
      order,
      profile,
      lang: receiptLang,
      paperSize,
    })
      .then((generated) => {
        preparedRef.current = generated;
        if (renderKey) setImageStatus({ key: renderKey, state: "ready" });
        triggerBlobDownload(generated.blob, generated.filename);
        notify(
          "success",
          t(
            lang,
            "Invoice image downloaded. Attach it in WhatsApp.",
            "ইনভয়েস ছবি ডাউনলোড হয়েছে। হোয়াটসঅ্যাপে সংযুক্ত করুন।"
          )
        );
        const link = document.createElement("a");
        link.href = whatsappUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      })
      .catch(() => {
        notify("error", t(lang, "Could not prepare invoice image", "ইনভয়েস ছবি তৈরি করা যায়নি"));
      })
      .finally(() => setSharing(false));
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
  const safeLogo =
    profile.logo_url &&
    (/^https?:\/\//i.test(profile.logo_url) ||
      /^data:image\/(png|jpeg|webp);base64,/i.test(profile.logo_url))
      ? profile.logo_url
      : "";
  const footerNote =
    profile.footer_note?.trim() ||
    t(receiptLang, "Thank you for your business.", "আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।");

  const previewWidthClass =
    paperSize === "80mm"
      ? "max-w-[320px] mx-auto"
      : paperSize === "a6"
        ? "max-w-[460px] mx-auto"
        : "w-full";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        sale
          ? t(lang, `Invoice ${sale.invoice_no}`, `ইনভয়েস ${sale.invoice_no}`)
          : t(lang, `Order ${order!.order_no}`, `অর্ডার ${order!.order_no}`)
      }
      size={paperSize === "a4" ? "xl" : "lg"}
    >
      {/* Controls Bar: Paper Size & Language */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 no-print">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-[#536058]">
            {t(lang, "Size", "সাইজ")}:
          </span>
          <div className="inline-flex rounded-lg border border-[#e3e6de] p-0.5 bg-[#f6f7f4]">
            {PAPER_SIZES.map((sz) => (
              <button
                key={sz.id}
                type="button"
                id={`btn-paper-${sz.id}`}
                onClick={() => setPaperSize(sz.id)}
                title={t(lang, sz.hintEn, sz.hintBn)}
                className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  paperSize === sz.id
                    ? "bg-white text-[var(--brand)] shadow-xs"
                    : "text-[#536058]"
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[#e3e6de] p-0.5 bg-[#f6f7f4]">
          {(["en", "bn"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setReceiptLang(code)}
              className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                receiptLang === code
                  ? "bg-white text-[var(--brand)] shadow-xs"
                  : "text-[#536058]"
              }`}
            >
              {code === "en" ? "English" : "বাংলা"}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Invoice Preview */}
      <div
        data-paper={paperSize}
        className={`print-invoice-area ${previewWidthClass} rounded-xl border border-[#e3e6de] bg-white ${
          paperSize === "80mm" ? "p-3.5 text-[11px]" : "p-5 text-xs"
        } space-y-3.5`}
      >
        <div
          className={`flex ${
            paperSize === "80mm"
              ? "flex-col items-start gap-2.5"
              : "items-start justify-between gap-3"
          } border-b border-dashed border-[#cdd3c7] pb-3.5`}
        >
          <div className="flex items-start gap-3 min-w-0">
            {safeLogo && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={safeLogo}
                alt={profile.business_name || "Shop Logo"}
                className={`${
                  paperSize === "80mm" ? "w-11 h-11" : "w-14 h-14"
                } rounded-lg object-contain border border-[#eff1ec] bg-white shrink-0`}
              />
            )}
            <div className="min-w-0">
              <h3
                className={`${
                  paperSize === "a4" ? "text-xl" : "text-base"
                } font-extrabold text-[#17201c] leading-tight`}
              >
                {profile.business_name || "HisabDesk Store"}
              </h3>
              {profile.address && (
                <p className="text-xs text-[#536058] mt-0.5 leading-snug">
                  {profile.address}
                </p>
              )}
              {profile.phone && (
                <p className="text-xs text-[#536058] flex items-center gap-1 mt-0.5 tabular-nums">
                  <Phone className="w-3 h-3 shrink-0 text-[#76827a]" />
                  <span>{profile.phone}</span>
                </p>
              )}
              {profile.email && (
                <p className="text-xs text-[#536058] flex items-center gap-1 mt-0.5 break-all">
                  <Mail className="w-3 h-3 shrink-0 text-[#76827a]" />
                  <span>{profile.email}</span>
                </p>
              )}
            </div>
          </div>

          <div
            className={`${
              paperSize === "80mm" ? "w-full flex items-center justify-between" : "text-right shrink-0"
            }`}
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">
                {sale
                  ? t(receiptLang, "Sales Invoice", "বিক্রয় ইনভয়েস")
                  : t(receiptLang, "Order Receipt", "অর্ডার রসিদ")}
              </div>
              <div className="font-bold text-sm text-[#17201c] tabular-nums mt-0.5">
                {docNo}
              </div>
            </div>
            <div className="text-xs text-[#536058] tabular-nums">
              {formatDateShort(docDate, receiptLang)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="min-w-0">
            <div className="text-[#76827a] font-semibold">
              {t(receiptLang, "Bill To", "ক্রেতা")}
            </div>
            <div className="font-bold text-[#17201c] mt-0.5 break-words">
              {customerName}
            </div>
            {targetPhone && (
              <div className="text-[#536058] tabular-nums">{targetPhone}</div>
            )}
            {order?.delivery_address && (
              <div className="text-[#536058] mt-0.5 leading-snug break-words">
                {order.delivery_address}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-[#76827a] font-semibold">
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
          <table className="w-full text-xs print-invoice-table">
            <thead>
              <tr className="border-y border-[#e3e6de] bg-[#f6f7f4] text-[#536058]">
                <th className="py-2 px-1.5 text-left font-bold">
                  {t(receiptLang, "Item", "পণ্য")}
                </th>
                <th className="py-2 px-1 text-right font-bold">
                  {t(receiptLang, "Qty", "পরিমাণ")}
                </th>
                <th className="py-2 px-1 text-right font-bold">
                  {t(receiptLang, "Rate", "দর")}
                </th>
                <th className="py-2 px-1.5 text-right font-bold">
                  {t(receiptLang, "Total", "মোট")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff1ec]">
              {items.map((item) => (
                <tr key={item.id} className="print-break-avoid">
                  <td className="py-2 px-1.5 font-medium text-[#17201c] break-words">
                    {item.product_name}
                  </td>
                  <td className="py-2 px-1 text-right tabular-nums text-[#536058] whitespace-nowrap">
                    {formatNumber(item.quantity, receiptLang)}
                  </td>
                  <td className="py-2 px-1 text-right tabular-nums text-[#536058] whitespace-nowrap">
                    {formatTaka(item.unit_price, receiptLang)}
                  </td>
                  <td className="py-2 px-1.5 text-right font-semibold tabular-nums text-[#17201c] whitespace-nowrap">
                    {formatTaka(item.line_total, receiptLang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-dashed border-[#cdd3c7] pt-3 space-y-1.5 text-xs print-break-avoid">
          <div className="flex justify-between text-[#536058]">
            <span>{t(receiptLang, "Subtotal", "সাবটোটাল")}</span>
            <span className="tabular-nums font-medium">
              {formatTaka(subtotal, receiptLang)}
            </span>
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
          <div className="flex justify-between text-[var(--brand-text)] font-semibold">
            <span>
              {sale
                ? t(receiptLang, "Paid", "পরিশোধিত")
                : t(receiptLang, "Advance Paid", "অগ্রিম")}
            </span>
            <span className="tabular-nums">{formatTaka(paid, receiptLang)}</span>
          </div>
          {due > 0 && (
            <div className="flex justify-between text-[#b42318] font-bold">
              <span>
                {sale ? t(receiptLang, "Due", "বাকি") : t(receiptLang, "COD / Due", "বাকি / COD")}
              </span>
              <span className="tabular-nums">{formatTaka(due, receiptLang)}</span>
            </div>
          )}
        </div>

        {notes && (
          <div className="text-[11px] text-[#536058] bg-[#f6f7f4] rounded-lg px-3 py-2 print-break-avoid">
            <span className="font-semibold">{t(receiptLang, "Note:", "নোট:")}</span> {notes}
          </div>
        )}

        <div className="text-center text-[11px] text-[#536058] border-t border-dashed border-[#e3e6de] pt-2.5 leading-relaxed print-break-avoid">
          {footerNote}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 space-y-2 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            disabled={sharing}
            id="btn-share-whatsapp"
            className="btn-whatsapp min-h-[44px]"
          >
            {sharing || (preparingImage && !preparedReady) ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MessageCircle className="w-4 h-4" />
            )}
            <span>
              {t(lang, "Send on WhatsApp", "হোয়াটসঅ্যাপে পাঠান")}
            </span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            id="btn-print-invoice"
            className="btn-primary min-h-[44px]"
          >
            <Printer className="w-4 h-4" />
            <span>
              {t(lang, `Print (${paperSize.toUpperCase()})`, `প্রিন্ট (${paperSize.toUpperCase()})`)}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadImage()}
            disabled={preparingImage}
            className="btn-secondary min-h-[44px] !text-xs"
          >
            <Download className="w-4 h-4" />
            <span>{t(lang, "Save Image", "ছবি ডাউনলোড")}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="btn-secondary min-h-[44px] !text-xs"
          >
            {copied ? (
              <Check className="w-4 h-4 text-[var(--brand)]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copied ? t(lang, "Copied", "কপি হয়েছে") : t(lang, "Copy Text", "টেক্সট কপি")}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
