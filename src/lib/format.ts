import type { BusinessProfile, Language, Order, Sale } from "./types";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/**
 * Formats numbers using South Asian / Bangladeshi comma grouping (e.g., 1,25,000)
 */
export function formatNumber(
  value: number,
  lang: Language = "en",
  decimals = 0
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
  return lang === "bn" ? toBanglaDigits(formatted) : formatted;
}

/**
 * Formats currency in Bangladeshi Taka (৳)
 */
export function formatTaka(
  amount: number,
  lang: Language = "en",
  options?: { showDecimals?: boolean; compact?: boolean }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);

  if (options?.compact) {
    if (abs >= 10000000) {
      const val = (abs / 10000000).toFixed(2).replace(/\.00$/, "");
      return `${sign}৳${lang === "bn" ? toBanglaDigits(val) + " কোটি" : val + " Cr"}`;
    }
    if (abs >= 100000) {
      const val = (abs / 100000).toFixed(2).replace(/\.00$/, "");
      return `${sign}৳${lang === "bn" ? toBanglaDigits(val) + " লক্ষ" : val + " L"}`;
    }
    if (abs >= 1000) {
      const val = (abs / 1000).toFixed(1).replace(/\.0$/, "");
      return `${sign}৳${lang === "bn" ? toBanglaDigits(val) + "k" : val + "k"}`;
    }
  }

  const hasFraction = Math.abs(abs - Math.round(abs)) > 0.004;
  const decimals = options?.showDecimals || hasFraction ? 2 : 0;
  return `${sign}৳${formatNumber(abs, lang, decimals)}`;
}

export function todayISO(): string {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function monthStartISO(): string {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const offset = start.getTimezoneOffset();
  const local = new Date(start.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function formatDateShort(isoDate: string, lang: Language = "en"): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  const formatted = dt.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return formatted;
}

export function formatDateDayMonth(isoDate: string, lang: Language = "en"): string {
  const [, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!m || !d) return isoDate;
  const dt = new Date(2026, m - 1, d);
  return dt.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
  });
}

/**
 * Normalizes Bangladesh phone numbers for WhatsApp links (e.g. 01712345678 -> 8801712345678)
 */
export function normalizeBDPhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `880${digits}`;
  return digits;
}

export function generateDocNumber(prefix: "INV" | "ORD", existing: string[]): string {
  const datePart = todayISO().replace(/-/g, "").slice(2);
  let seq = existing.length + 1;
  let candidate = `${prefix}-${datePart}-${String(seq).padStart(3, "0")}`;
  const set = new Set(existing);
  while (set.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${datePart}-${String(seq).padStart(3, "0")}`;
  }
  return candidate;
}

export function buildSaleWhatsAppText(
  sale: Sale,
  profile: BusinessProfile,
  lang: Language
): string {
  const isBn = lang === "bn";
  const business = profile.business_name || "HisabDesk";
  const header = isBn
    ? `*${business} - বিক্রয় ইনভয়েস*`
    : `*${business} - Sales Invoice*`;
  const lines = sale.items.map(
    (item, idx) =>
      `${isBn ? toBanglaDigits(idx + 1) : idx + 1}. ${item.product_name} × ${formatNumber(item.quantity, lang)} = ${formatTaka(item.line_total, lang)}`
  );

  const parts = [
    header,
    profile.address ? profile.address : null,
    profile.phone ? `${isBn ? "ফোন" : "Phone"}: ${profile.phone}` : null,
    profile.email ? `${isBn ? "ইমেইল" : "Email"}: ${profile.email}` : null,
    "----------------------------",
    isBn
      ? `ইনভয়েস: *${sale.invoice_no}*`
      : `Invoice: *${sale.invoice_no}*`,
    isBn
      ? `তারিখ: ${formatDateShort(sale.sale_date, "bn")}`
      : `Date: ${formatDateShort(sale.sale_date, "en")}`,
    isBn
      ? `ক্রেতা: ${sale.customer_name}`
      : `Customer: ${sale.customer_name}`,
    sale.customer_phone ? `${isBn ? "মোবাইল" : "Phone"}: ${sale.customer_phone}` : null,
    "----------------------------",
    ...lines,
    "----------------------------",
    `${isBn ? "সাবটোটাল" : "Subtotal"}: ${formatTaka(sale.subtotal, lang)}`,
    sale.discount > 0
      ? `${isBn ? "ডিসকাউন্ট" : "Discount"}: -${formatTaka(sale.discount, lang)}`
      : null,
    sale.delivery_charge > 0
      ? `${isBn ? "ডেলিভারি চার্জ" : "Delivery"}: ${formatTaka(sale.delivery_charge, lang)}`
      : null,
    `*${isBn ? "সর্বমোট" : "Total"}: ${formatTaka(sale.total_amount, lang)}*`,
    `${isBn ? "পরিশোধিত" : "Paid"}: ${formatTaka(sale.paid_amount, lang)} (${sale.payment_method.toUpperCase()})`,
    sale.due_amount > 0
      ? `*${isBn ? "বাকি" : "Due"}: ${formatTaka(sale.due_amount, lang)}*`
      : isBn
        ? "সম্পূর্ণ পরিশোধিত"
        : "Paid in Full",
    sale.notes ? `${isBn ? "নোট" : "Note"}: ${sale.notes}` : null,
    "",
    profile.footer_note?.trim()
      ? profile.footer_note.trim()
      : isBn
        ? "আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।"
        : "Thank you for your business.",
  ].filter(Boolean);

  return parts.join("\n");
}

export function buildOrderWhatsAppText(
  order: Order,
  profile: BusinessProfile,
  lang: Language
): string {
  const isBn = lang === "bn";
  const business = profile.business_name || "HisabDesk";
  const header = isBn
    ? `*${business} - অর্ডার রসিদ*`
    : `*${business} - Order Confirmation*`;
  const lines = order.items.map(
    (item, idx) =>
      `${isBn ? toBanglaDigits(idx + 1) : idx + 1}. ${item.product_name} × ${formatNumber(item.quantity, lang)} = ${formatTaka(item.line_total, lang)}`
  );

  const parts = [
    header,
    profile.address ? profile.address : null,
    profile.phone ? `${isBn ? "ফোন" : "Phone"}: ${profile.phone}` : null,
    profile.email ? `${isBn ? "ইমেইল" : "Email"}: ${profile.email}` : null,
    "----------------------------",
    `${isBn ? "অর্ডার নং" : "Order No"}: *${order.order_no}*`,
    `${isBn ? "স্ট্যাটাস" : "Status"}: *${order.status.toUpperCase()}*`,
    `${isBn ? "তারিখ" : "Date"}: ${formatDateShort(order.order_date, lang)}`,
    `${isBn ? "ক্রেতা" : "Customer"}: ${order.customer_name}`,
    order.customer_phone ? `${isBn ? "মোবাইল" : "Phone"}: ${order.customer_phone}` : null,
    order.delivery_address
      ? `${isBn ? "ঠিকানা" : "Address"}: ${order.delivery_address}`
      : null,
    "----------------------------",
    ...lines,
    "----------------------------",
    `${isBn ? "সাবটোটাল" : "Subtotal"}: ${formatTaka(order.subtotal, lang)}`,
    order.discount > 0
      ? `${isBn ? "ডিসকাউন্ট" : "Discount"}: -${formatTaka(order.discount, lang)}`
      : null,
    order.delivery_charge > 0
      ? `${isBn ? "ডেলিভারি চার্জ" : "Delivery"}: ${formatTaka(order.delivery_charge, lang)}`
      : null,
    `*${isBn ? "সর্বমোট" : "Total"}: ${formatTaka(order.total_amount, lang)}*`,
    order.advance_paid > 0
      ? `${isBn ? "অগ্রিম" : "Advance"}: ${formatTaka(order.advance_paid, lang)}`
      : null,
    `*${isBn ? "বাকি / COD" : "Due / COD"}: ${formatTaka(order.due_amount, lang)}*`,
    order.notes ? `${isBn ? "কাস্টম নোট" : "Note"}: ${order.notes}` : null,
    "",
    profile.footer_note?.trim()
      ? profile.footer_note.trim()
      : isBn
        ? "অর্ডারের জন্য ধন্যবাদ! দ্রুত ডেলিভারি করা হবে।"
        : "Thank you for your order! We will deliver it shortly.",
  ].filter(Boolean);

  return parts.join("\n");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeBDPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\r\n");

  // Add UTF-8 BOM so Bangla characters display correctly in Microsoft Excel
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
