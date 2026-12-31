import type { BusinessProfile, Language, Order, PaperSize, Sale } from "@/lib/types";
import { formatDateShort, formatNumber, formatTaka } from "@/lib/format";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";

export interface PreparedInvoiceImage {
  blob: Blob;
  file: File;
  filename: string;
  width: number;
  height: number;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = (text ?? "").trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard-break overly long single tokens
        let chunk = "";
        for (const ch of word) {
          const next = chunk + ch;
          if (ctx.measureText(next).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadSafeLogoImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const isSafe =
    /^https?:\/\//i.test(url) ||
    /^data:image\/(png|jpeg|webp);base64,/i.test(url);
  if (!isSafe) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function resolveCanvasFontFamily(): string {
  if (typeof window === "undefined") {
    return `"Anek Bangla", "Noto Sans Bengali", system-ui, sans-serif`;
  }
  const computed = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-anek-bangla")
    .trim();
  const base = computed || `"Anek Bangla"`;
  return `${base}, "Anek Bangla", "Noto Sans Bengali", system-ui, -apple-system, sans-serif`;
}

function resolveBrandColor(): string {
  if (typeof window === "undefined") return "#0f6a4f";
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue("--brand")
    .trim();
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val : "#0f6a4f";
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

export async function renderInvoiceImage(params: {
  sale?: Sale | null;
  order?: Order | null;
  profile: BusinessProfile;
  lang: Language;
  paperSize?: PaperSize;
}): Promise<PreparedInvoiceImage> {
  const { sale, order, profile, lang, paperSize = "a6" } = params;
  if (!sale && !order) {
    throw new Error("No invoice record provided.");
  }

  // Wait for Anek Bangla webfont to finish loading for crisp Bangla + English rendering
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback font if document.fonts fails
    }
  }

  const fontFamily = resolveCanvasFontFamily();
  const brand = resolveBrandColor();
  const logoImg = await loadSafeLogoImage(profile.logo_url);

  const isSlip = paperSize === "80mm";
  const logicalWidth = isSlip ? 480 : paperSize === "a4" ? 760 : 600;
  const scale = isSlip ? 2.5 : 2.5;
  const padX = isSlip ? 28 : 40;
  const padY = isSlip ? 30 : 38;
  const contentW = logicalWidth - padX * 2;

  const docNo = sale ? sale.invoice_no : order!.order_no;
  const docDate = sale ? sale.sale_date : order!.order_date;
  const customerName = sale ? sale.customer_name : order!.customer_name;
  const customerPhone = sale ? sale.customer_phone : order!.customer_phone;
  const deliveryAddress = order?.delivery_address ?? "";
  const items = sale ? sale.items : order!.items;
  const subtotal = sale ? sale.subtotal : order!.subtotal;
  const discount = sale ? sale.discount : order!.discount;
  const delivery = sale ? sale.delivery_charge : order!.delivery_charge;
  const total = sale ? sale.total_amount : order!.total_amount;
  const paid = sale ? sale.paid_amount : order!.advance_paid;
  const due = sale ? sale.due_amount : order!.due_amount;
  const notes = sale ? sale.notes : order!.notes;
  const methodLabel = sale
    ? PAYMENT_METHOD_LABELS[sale.payment_method][lang]
    : ORDER_STATUS_LABELS[order!.status][lang];
  const footerNote =
    profile.footer_note?.trim() ||
    t(lang, "Thank you for your business.", "আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।");

  // Column layout for items table
  const colQtyX = padX + contentW * 0.56;
  const colRateX = padX + contentW * 0.77;
  const colTotalX = padX + contentW;
  const nameColMaxW = contentW * 0.50;

  // Measure pass using an offscreen canvas
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) throw new Error("Canvas context unavailable.");

  const leftHeaderMaxW = isSlip ? contentW : contentW * 0.62 - (logoImg ? 72 : 0);
  mctx.font = `700 ${isSlip ? 22 : 24}px ${fontFamily}`;
  const shopNameLines = wrapLines(
    mctx,
    profile.business_name || "HisabDesk Store",
    leftHeaderMaxW
  );
  mctx.font = `400 13px ${fontFamily}`;
  const shopMetaLines: string[] = [];
  if (profile.address) shopMetaLines.push(...wrapLines(mctx, profile.address, leftHeaderMaxW));
  if (profile.phone) shopMetaLines.push(`${t(lang, "Phone", "ফোন")}: ${profile.phone}`);
  if (profile.email) shopMetaLines.push(`${t(lang, "Email", "ইমেইল")}: ${profile.email}`);

  const headerLeftH =
    shopNameLines.length * (isSlip ? 26 : 29) + shopMetaLines.length * 18;
  const headerBlockH = Math.max(logoImg ? 64 : 0, headerLeftH) + (isSlip ? 68 : 0);

  mctx.font = `400 13px ${fontFamily}`;
  const addrLines = deliveryAddress ? wrapLines(mctx, deliveryAddress, contentW * 0.62) : [];
  const customerBlockH = 22 + 22 + (customerPhone ? 18 : 0) + addrLines.length * 18;

  mctx.font = `500 13.5px ${fontFamily}`;
  const measuredItems = items.map((item) => {
    const lines = wrapLines(mctx, item.product_name, nameColMaxW);
    const rowH = Math.max(30, lines.length * 18 + 14);
    return { item, lines, rowH };
  });
  const itemsHeight = measuredItems.reduce((sum, r) => sum + r.rowH, 0);

  let totalsH = 24; // Subtotal
  if (discount > 0) totalsH += 22;
  if (delivery > 0) totalsH += 22;
  totalsH += 38; // Grand Total
  totalsH += 24; // Paid
  if (due > 0) totalsH += 26;

  mctx.font = `400 12.5px ${fontFamily}`;
  const noteLines = notes
    ? wrapLines(mctx, `${t(lang, "Note", "নোট")}: ${notes}`, contentW - 24)
    : [];
  const noteBlockH = noteLines.length > 0 ? noteLines.length * 17 + 26 : 0;

  mctx.font = `400 12.5px ${fontFamily}`;
  const footerLines = wrapLines(mctx, footerNote, contentW);
  const footerBlockH = footerLines.length * 18 + 26;

  const logicalHeight =
    padY +
    6 + // top brand accent bar
    16 +
    headerBlockH +
    20 + // divider
    customerBlockH +
    18 +
    32 + // table header
    itemsHeight +
    18 +
    totalsH +
    16 +
    noteBlockH +
    footerBlockH +
    padY;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(logicalWidth * scale);
  canvas.height = Math.round(logicalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  ctx.scale(scale, scale);

  // Plain crisp white background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Top subtle accent line
  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, logicalWidth, 6);

  let y = padY + 14;

  // Header: Shop logo & details
  const docTitle = sale
    ? t(lang, "SALES INVOICE", "বিক্রয় ইনভয়েস")
    : t(lang, "ORDER RECEIPT", "অর্ডার রসিদ");

  let textStartX = padX;
  if (logoImg) {
    const logoSize = isSlip ? 52 : 58;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, y, logoSize, logoSize, 8);
    ctx.clip();
    const ratio = Math.min(logoSize / logoImg.width, logoSize / logoImg.height);
    const drawW = logoImg.width * ratio;
    const drawH = logoImg.height * ratio;
    ctx.drawImage(
      logoImg,
      padX + (logoSize - drawW) / 2,
      y + (logoSize - drawH) / 2,
      drawW,
      drawH
    );
    ctx.restore();
    textStartX = padX + logoSize + 14;
  }

  let ly = y;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#17201c";
  ctx.font = `700 ${isSlip ? 22 : 24}px ${fontFamily}`;
  for (const line of shopNameLines) {
    ctx.fillText(line, textStartX, ly);
    ly += isSlip ? 26 : 29;
  }
  ctx.fillStyle = "#4b5750";
  ctx.font = `400 13px ${fontFamily}`;
  for (const line of shopMetaLines) {
    ctx.fillText(line, textStartX, ly + 2);
    ly += 18;
  }

  if (isSlip) {
    y = Math.max(ly, y + (logoImg ? 56 : 0)) + 14;
    ctx.textAlign = "left";
    ctx.fillStyle = brand;
    ctx.font = `700 12px ${fontFamily}`;
    ctx.fillText(docTitle, padX, y);
    ctx.fillStyle = "#17201c";
    ctx.font = `700 16px ${fontFamily}`;
    ctx.fillText(docNo, padX, y + 17);
    ctx.textAlign = "right";
    ctx.fillStyle = "#4b5750";
    ctx.font = `500 13px ${fontFamily}`;
    ctx.fillText(formatDateShort(docDate, lang), padX + contentW, y + 19);
    y += 50;
  } else {
    ctx.textAlign = "right";
    ctx.fillStyle = brand;
    ctx.font = `700 11.5px ${fontFamily}`;
    ctx.fillText(docTitle, padX + contentW, y + 2);
    ctx.fillStyle = "#17201c";
    ctx.font = `700 18px ${fontFamily}`;
    ctx.fillText(docNo, padX + contentW, y + 20);
    ctx.fillStyle = "#4b5750";
    ctx.font = `500 13px ${fontFamily}`;
    ctx.fillText(formatDateShort(docDate, lang), padX + contentW, y + 44);
    y = Math.max(ly, y + (logoImg ? 64 : 62)) + 12;
  }

  drawDashedLine(ctx, padX, padX + contentW, y, "#c8cfc4");
  y += 16;

  // Customer & Payment Info
  ctx.textAlign = "left";
  ctx.fillStyle = "#6c7870";
  ctx.font = `600 11.5px ${fontFamily}`;
  ctx.fillText(t(lang, "BILL TO", "ক্রেতা"), padX, y);

  ctx.textAlign = "right";
  ctx.fillText(
    sale
      ? t(lang, "PAYMENT", "পেমেন্ট মাধ্যম")
      : t(lang, "STATUS", "অর্ডার স্ট্যাটাস"),
    padX + contentW,
    y
  );

  y += 18;
  ctx.textAlign = "left";
  ctx.fillStyle = "#17201c";
  ctx.font = `700 15px ${fontFamily}`;
  ctx.fillText(customerName, padX, y);

  ctx.textAlign = "right";
  ctx.fillStyle = "#17201c";
  ctx.font = `700 14px ${fontFamily}`;
  ctx.fillText(methodLabel, padX + contentW, y);

  let cy = y + 21;
  ctx.textAlign = "left";
  ctx.fillStyle = "#4b5750";
  ctx.font = `400 13px ${fontFamily}`;
  if (customerPhone) {
    ctx.fillText(customerPhone, padX, cy);
    cy += 18;
  }
  for (const line of addrLines) {
    ctx.fillText(line, padX, cy);
    cy += 18;
  }

  y = cy + 16;

  // Table header
  ctx.fillStyle = "#f4f6f3";
  ctx.fillRect(padX, y, contentW, 30);
  ctx.strokeStyle = "#d9dfd6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(padX + contentW, y);
  ctx.moveTo(padX, y + 30);
  ctx.lineTo(padX + contentW, y + 30);
  ctx.stroke();

  ctx.fillStyle = "#3f4c45";
  ctx.font = `700 12.5px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(t(lang, "Item", "পণ্য"), padX + 8, y + 15);
  ctx.textAlign = "right";
  ctx.fillText(t(lang, "Qty", "পরিমাণ"), colQtyX, y + 15);
  ctx.fillText(t(lang, "Rate", "দর"), colRateX, y + 15);
  ctx.fillText(t(lang, "Total", "মোট"), colTotalX - 8, y + 15);

  y += 30;
  ctx.textBaseline = "top";

  // Table rows
  for (const { item, lines, rowH } of measuredItems) {
    const rowTop = y + 8;
    ctx.textAlign = "left";
    ctx.fillStyle = "#17201c";
    ctx.font = `500 13.5px ${fontFamily}`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, padX + 8, rowTop + idx * 18);
    });

    ctx.textAlign = "right";
    ctx.fillStyle = "#4b5750";
    ctx.font = `500 13px ${fontFamily}`;
    ctx.fillText(formatNumber(item.quantity, lang), colQtyX, rowTop);
    ctx.fillText(formatTaka(item.unit_price, lang), colRateX, rowTop);

    ctx.fillStyle = "#17201c";
    ctx.font = `700 13.5px ${fontFamily}`;
    ctx.fillText(formatTaka(item.line_total, lang), colTotalX - 8, rowTop);

    y += rowH;
    ctx.strokeStyle = "#eaeee8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + contentW, y);
    ctx.stroke();
  }

  y += 16;

  // Totals
  const drawTotalRow = (
    label: string,
    value: string,
    opts?: { color?: string; bold?: boolean; size?: number }
  ) => {
    const size = opts?.size ?? 13.5;
    ctx.font = `${opts?.bold ? 700 : 500} ${size}px ${fontFamily}`;
    ctx.fillStyle = opts?.color ?? "#4b5750";
    ctx.textAlign = "left";
    ctx.fillText(label, padX + 4, y);
    ctx.textAlign = "right";
    ctx.fillText(value, padX + contentW - 4, y);
    y += size + 10;
  };

  drawTotalRow(t(lang, "Subtotal", "সাবটোটাল"), formatTaka(subtotal, lang));
  if (discount > 0) {
    drawTotalRow(
      t(lang, "Discount", "ডিসকাউন্ট"),
      `-${formatTaka(discount, lang)}`
    );
  }
  if (delivery > 0) {
    drawTotalRow(
      t(lang, "Delivery Charge", "ডেলিভারি চার্জ"),
      formatTaka(delivery, lang)
    );
  }

  ctx.strokeStyle = "#d0d7cc";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y - 2);
  ctx.lineTo(padX + contentW, y - 2);
  ctx.stroke();
  y += 8;

  drawTotalRow(
    t(lang, "Grand Total", "সর্বমোট"),
    formatTaka(total, lang),
    { color: "#17201c", bold: true, size: 17 }
  );
  drawTotalRow(
    sale
      ? t(lang, "Paid", "পরিশোধিত")
      : t(lang, "Advance Paid", "অগ্রিম পরিশোধ"),
    formatTaka(paid, lang),
    { color: brand, bold: true, size: 14 }
  );
  if (due > 0) {
    drawTotalRow(
      sale ? t(lang, "Due", "বাকি") : t(lang, "COD / Due", "বাকি / COD"),
      formatTaka(due, lang),
      { color: "#b42318", bold: true, size: 14.5 }
    );
  }

  // Note box
  if (noteLines.length > 0) {
    y += 6;
    const boxH = noteLines.length * 17 + 16;
    ctx.fillStyle = "#f5f7f4";
    ctx.fillRect(padX, y, contentW, boxH);
    ctx.fillStyle = "#4b5750";
    ctx.font = `400 12.5px ${fontFamily}`;
    ctx.textAlign = "left";
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 12, y + 9 + idx * 17);
    });
    y += boxH + 14;
  } else {
    y += 10;
  }

  drawDashedLine(ctx, padX, padX + contentW, y, "#d5dcd2");
  y += 14;

  // Footer note
  ctx.textAlign = "center";
  ctx.fillStyle = "#5a665f";
  ctx.font = `500 12.5px ${fontFamily}`;
  for (const line of footerLines) {
    ctx.fillText(line, padX + contentW / 2, y);
    y += 18;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not create invoice image."))),
      "image/png",
      1
    );
  });

  const safeDoc = docNo.replace(/[^a-zA-Z0-9\-_]/g, "");
  const filename = `${safeDoc || "invoice"}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  return {
    blob,
    file,
    filename,
    width: canvas.width,
    height: canvas.height,
  };
}
