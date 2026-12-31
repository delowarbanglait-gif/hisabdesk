import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  AppDataMode,
  BusinessProfile,
  Expense,
  ExpenseInput,
  Language,
  Order,
  OrderInput,
  OrderStatus,
  PaperSize,
  PaymentStatus,
  Product,
  ProductInput,
  Sale,
  SaleInput,
} from "@/lib/types";
import { generateDocNumber } from "@/lib/format";
import { buildInitialPreviewDataset, type PreviewDataset } from "./demo-seed";

const PREVIEW_STORAGE_KEY = "hisabdesk_preview_data_v1";

export function getDataMode(): AppDataMode {
  return isSupabaseConfigured() ? "supabase" : "preview";
}

function readPreview(): PreviewDataset {
  if (typeof window === "undefined") return buildInitialPreviewDataset();
  try {
    const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PreviewDataset;
    }
  } catch {
    // Fallback to clean seed if storage is unreadable
  }
  const seed = buildInitialPreviewDataset();
  writePreview(seed);
  return seed;
}

function writePreview(data: PreviewDataset): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function computePaymentStatus(total: number, paid: number): PaymentStatus {
  if (paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "unpaid";
}

function normalizePaperSize(value: unknown): PaperSize {
  if (value === "a4" || value === "80mm" || value === "a6") return value;
  return "a6";
}

async function requireCurrentUser(supabase: ReturnType<typeof createClient>) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("Please sign in to access your workspace.");
  }
  return user;
}

export async function loadAllData(): Promise<{
  profile: BusinessProfile;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  orders: Order[];
}> {
  if (getDataMode() === "preview") {
    const data = readPreview();
    return {
      ...data,
      profile: {
        ...data.profile,
        auth_email: data.profile.auth_email ?? data.profile.email,
        default_paper_size: normalizePaperSize(data.profile.default_paper_size),
      },
    };
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);

  // Strict per-user isolation: even the super admin only sees their own shop data
  // on non-admin pages. Other users' data is strictly limited to /super-admin RPCs.
  const [profileRes, productsRes, salesRes, expensesRes, ordersRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("products")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales")
        .select("*, items:sale_items(*)")
        .eq("user_id", user.id)
        .eq("items.user_id", user.id)
        .order("sale_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("expenses")
        .select("*")
        .eq("user_id", user.id)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("*, items:order_items(*)")
        .eq("user_id", user.id)
        .eq("items.user_id", user.id)
        .order("order_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

  if (productsRes.error) throw new Error(productsRes.error.message);
  if (salesRes.error) throw new Error(salesRes.error.message);
  if (expensesRes.error) throw new Error(expensesRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);

  const profileRow = profileRes.data;
  const profile: BusinessProfile = profileRow
    ? {
        id: profileRow.id,
        business_name: profileRow.business_name,
        owner_name: profileRow.owner_name,
        phone: profileRow.phone,
        address: profileRow.address,
        currency: profileRow.currency ?? "BDT",
        language: (profileRow.language as Language) ?? "en",
        email: profileRow.email ?? "",
        auth_email: user.email,
        logo_url: profileRow.logo_url ?? "",
        footer_note: profileRow.footer_note ?? "",
        default_paper_size: normalizePaperSize(profileRow.default_paper_size),
      }
    : {
        id: user.id,
        business_name: "HisabDesk Store",
        owner_name: user.email?.split("@")[0] ?? "",
        phone: "",
        address: "",
        currency: "BDT",
        language: "en",
        email: "",
        auth_email: user.email,
        logo_url: "",
        footer_note: "",
        default_paper_size: "a6",
      };

  const normalizeNum = (v: unknown) => Number(v ?? 0);

  const products: Product[] = (productsRes.data ?? []).map((p) => ({
    ...p,
    cost_price: normalizeNum(p.cost_price),
    selling_price: normalizeNum(p.selling_price),
    stock_qty: normalizeNum(p.stock_qty),
    low_stock_threshold: normalizeNum(p.low_stock_threshold),
  }));

  const sales: Sale[] = (salesRes.data ?? []).map((s) => ({
    ...s,
    subtotal: normalizeNum(s.subtotal),
    discount: normalizeNum(s.discount),
    delivery_charge: normalizeNum(s.delivery_charge),
    total_amount: normalizeNum(s.total_amount),
    cost_total: normalizeNum(s.cost_total),
    profit_total: normalizeNum(s.profit_total),
    paid_amount: normalizeNum(s.paid_amount),
    due_amount: normalizeNum(s.due_amount),
    items: (s.items ?? []).map((it: Record<string, unknown>) => ({
      id: String(it.id),
      sale_id: String(it.sale_id),
      product_id: it.product_id ? String(it.product_id) : null,
      product_name: String(it.product_name),
      quantity: normalizeNum(it.quantity),
      unit_price: normalizeNum(it.unit_price),
      cost_price: normalizeNum(it.cost_price),
      line_total: normalizeNum(it.line_total),
      line_profit: normalizeNum(it.line_profit),
    })),
  }));

  const expenses: Expense[] = (expensesRes.data ?? []).map((e) => ({
    ...e,
    amount: normalizeNum(e.amount),
  }));

  const orders: Order[] = (ordersRes.data ?? []).map((o) => ({
    ...o,
    subtotal: normalizeNum(o.subtotal),
    discount: normalizeNum(o.discount),
    delivery_charge: normalizeNum(o.delivery_charge),
    total_amount: normalizeNum(o.total_amount),
    advance_paid: normalizeNum(o.advance_paid),
    due_amount: normalizeNum(o.due_amount),
    items: (o.items ?? []).map((it: Record<string, unknown>) => ({
      id: String(it.id),
      order_id: String(it.order_id),
      product_id: it.product_id ? String(it.product_id) : null,
      product_name: String(it.product_name),
      quantity: normalizeNum(it.quantity),
      unit_price: normalizeNum(it.unit_price),
      cost_price: normalizeNum(it.cost_price),
      line_total: normalizeNum(it.line_total),
    })),
  }));

  return { profile, products, sales, expenses, orders };
}

export async function updateBusinessProfile(
  updates: Partial<
    Pick<
      BusinessProfile,
      | "business_name"
      | "owner_name"
      | "phone"
      | "address"
      | "language"
      | "email"
      | "logo_url"
      | "footer_note"
      | "default_paper_size"
    >
  >
): Promise<BusinessProfile> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    db.profile = {
      ...db.profile,
      ...updates,
      default_paper_size: normalizePaperSize(
        updates.default_paper_size ?? db.profile.default_paper_size
      ),
    };
    writePreview(db);
    return {
      ...db.profile,
      auth_email: db.profile.auth_email ?? db.profile.email,
    };
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);

  const { data, error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, ...updates })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    business_name: data.business_name,
    owner_name: data.owner_name,
    phone: data.phone,
    address: data.address,
    currency: data.currency ?? "BDT",
    language: (data.language as Language) ?? "en",
    email: data.email ?? "",
    auth_email: user.email,
    logo_url: data.logo_url ?? "",
    footer_note: data.footer_note ?? "",
    default_paper_size: normalizePaperSize(data.default_paper_size),
  };
}

export async function uploadShopLogo(file: File): Promise<string> {
  const allowed = ["image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Only PNG, JPG, or WebP logo images are allowed.");
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Logo image must be 2MB or smaller.");
  }

  if (getDataMode() === "preview") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Could not read logo file."));
      };
      reader.onerror = () => reject(new Error("Could not read logo file."));
      reader.readAsDataURL(file);
    });
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/logo-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from("shop-logos").upload(path, file, {
    contentType: file.type,
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from("shop-logos").getPublicUrl(path);
  return data.publicUrl;
}

// ============================================================================
// PRODUCTS CRUD
// ============================================================================
export async function createProduct(input: ProductInput): Promise<Product> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const now = new Date().toISOString();
    const product: Product = {
      id: makeId("prod"),
      ...input,
      created_at: now,
      updated_at: now,
    };
    db.products = [product, ...db.products];
    writePreview(db);
    return product;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data, error } = await supabase
    .from("products")
    .insert({ ...input, user_id: user.id })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    ...data,
    cost_price: Number(data.cost_price),
    selling_price: Number(data.selling_price),
    stock_qty: Number(data.stock_qty),
    low_stock_threshold: Number(data.low_stock_threshold),
  };
}

export async function updateProduct(id: string, input: ProductInput): Promise<Product> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Product not found");
    const updated: Product = {
      ...db.products[idx],
      ...input,
      updated_at: new Date().toISOString(),
    };
    db.products[idx] = updated;
    writePreview(db);
    return updated;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data, error } = await supabase
    .from("products")
    .update(input)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    ...data,
    cost_price: Number(data.cost_price),
    selling_price: Number(data.selling_price),
    stock_qty: Number(data.stock_qty),
    low_stock_threshold: Number(data.low_stock_threshold),
  };
}

export async function adjustProductStock(id: string, delta: number): Promise<number> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const item = db.products.find((p) => p.id === id);
    if (!item) throw new Error("Product not found");
    item.stock_qty = Math.max(0, item.stock_qty + delta);
    item.updated_at = new Date().toISOString();
    writePreview(db);
    return item.stock_qty;
  }

  const supabase = createClient();
  const { data, error } = await supabase.rpc("adjust_product_stock", {
    p_product_id: id,
    p_delta: delta,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export async function deleteProduct(id: string): Promise<void> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    db.products = db.products.filter((p) => p.id !== id);
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// SALES CRUD
// ============================================================================
export async function createSale(input: SaleInput, existingInvoices: string[]): Promise<Sale> {
  const invoiceNo = generateDocNumber("INV", existingInvoices);
  const subtotal = input.items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);
  const costTotal = input.items.reduce((sum, i) => sum + i.quantity * i.cost_price, 0);
  const totalAmount = Math.max(0, subtotal - input.discount + input.delivery_charge);
  const profitTotal = subtotal - input.discount - costTotal;
  const paidAmount = Math.min(totalAmount, Math.max(0, input.paid_amount));
  const dueAmount = Math.max(0, totalAmount - paidAmount);
  const paymentStatus = computePaymentStatus(totalAmount, paidAmount);

  if (getDataMode() === "preview") {
    const db = readPreview();
    const now = new Date().toISOString();
    const saleId = makeId("sale");
    const sale: Sale = {
      id: saleId,
      invoice_no: invoiceNo,
      customer_name: input.customer_name || "Walk-in Customer",
      customer_phone: input.customer_phone,
      subtotal,
      discount: input.discount,
      delivery_charge: input.delivery_charge,
      total_amount: totalAmount,
      cost_total: costTotal,
      profit_total: profitTotal,
      paid_amount: paidAmount,
      due_amount: dueAmount,
      payment_method: input.payment_method,
      payment_status: paymentStatus,
      notes: input.notes,
      sale_date: input.sale_date,
      created_at: now,
      updated_at: now,
      items: input.items.map((it) => ({
        id: makeId("si"),
        sale_id: saleId,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        cost_price: it.cost_price,
        line_total: it.quantity * it.unit_price,
        line_profit: (it.unit_price - it.cost_price) * it.quantity,
      })),
    };

    // Deduct stock
    for (const it of input.items) {
      if (!it.product_id) continue;
      const prod = db.products.find((p) => p.id === it.product_id);
      if (prod) {
        prod.stock_qty = Math.max(0, prod.stock_qty - it.quantity);
        prod.updated_at = now;
      }
    }

    db.sales = [sale, ...db.sales];
    writePreview(db);
    return sale;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data: saleId, error } = await supabase.rpc("create_sale_atomic", {
    p_invoice_no: invoiceNo,
    p_customer_name: input.customer_name || "Walk-in Customer",
    p_customer_phone: input.customer_phone,
    p_discount: input.discount,
    p_delivery_charge: input.delivery_charge,
    p_paid_amount: input.paid_amount,
    p_payment_method: input.payment_method,
    p_notes: input.notes,
    p_sale_date: input.sale_date,
    p_items: input.items,
  });

  if (error) throw new Error(error.message);

  const { data: created, error: fetchErr } = await supabase
    .from("sales")
    .select("*, items:sale_items(*)")
    .eq("id", saleId)
    .eq("user_id", user.id)
    .eq("items.user_id", user.id)
    .single();

  if (fetchErr || !created) throw new Error(fetchErr?.message ?? "Failed to load created sale");
  return {
    ...created,
    subtotal: Number(created.subtotal),
    discount: Number(created.discount),
    delivery_charge: Number(created.delivery_charge),
    total_amount: Number(created.total_amount),
    cost_total: Number(created.cost_total),
    profit_total: Number(created.profit_total),
    paid_amount: Number(created.paid_amount),
    due_amount: Number(created.due_amount),
    items: (created.items ?? []).map((it: Record<string, unknown>) => ({
      id: String(it.id),
      sale_id: String(it.sale_id),
      product_id: it.product_id ? String(it.product_id) : null,
      product_name: String(it.product_name),
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
      cost_price: Number(it.cost_price),
      line_total: Number(it.line_total),
      line_profit: Number(it.line_profit),
    })),
  };
}

export async function updateSalePayment(
  id: string,
  updates: {
    paid_amount: number;
    payment_method: Sale["payment_method"];
    notes: string;
    total_amount: number;
  }
): Promise<void> {
  const paid = Math.min(updates.total_amount, Math.max(0, updates.paid_amount));
  const due = Math.max(0, updates.total_amount - paid);
  const status = computePaymentStatus(updates.total_amount, paid);

  if (getDataMode() === "preview") {
    const db = readPreview();
    const sale = db.sales.find((s) => s.id === id);
    if (!sale) throw new Error("Sale not found");
    sale.paid_amount = paid;
    sale.due_amount = due;
    sale.payment_status = status;
    sale.payment_method = updates.payment_method;
    sale.notes = updates.notes;
    sale.updated_at = new Date().toISOString();
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { error } = await supabase
    .from("sales")
    .update({
      paid_amount: paid,
      due_amount: due,
      payment_status: status,
      payment_method: updates.payment_method,
      notes: updates.notes,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);
}

export async function deleteSale(id: string): Promise<void> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const sale = db.sales.find((s) => s.id === id);
    if (sale) {
      for (const it of sale.items) {
        if (!it.product_id) continue;
        const prod = db.products.find((p) => p.id === it.product_id);
        if (prod) prod.stock_qty += it.quantity;
      }
    }
    db.sales = db.sales.filter((s) => s.id !== id);
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const { error } = await supabase.rpc("delete_sale_atomic", { p_sale_id: id });
  if (error) throw new Error(error.message);
}

// ============================================================================
// EXPENSES CRUD
// ============================================================================
export async function createExpense(input: ExpenseInput): Promise<Expense> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const now = new Date().toISOString();
    const expense: Expense = {
      id: makeId("exp"),
      ...input,
      created_at: now,
      updated_at: now,
    };
    db.expenses = [expense, ...db.expenses];
    writePreview(db);
    return expense;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data, error } = await supabase
    .from("expenses")
    .insert({ ...input, user_id: user.id })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return { ...data, amount: Number(data.amount) };
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<Expense> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const idx = db.expenses.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error("Expense not found");
    const updated: Expense = {
      ...db.expenses[idx],
      ...input,
      updated_at: new Date().toISOString(),
    };
    db.expenses[idx] = updated;
    writePreview(db);
    return updated;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data, error } = await supabase
    .from("expenses")
    .update(input)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return { ...data, amount: Number(data.amount) };
}

export async function deleteExpense(id: string): Promise<void> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    db.expenses = db.expenses.filter((e) => e.id !== id);
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// ORDERS CRUD
// ============================================================================
export async function createOrder(
  input: OrderInput,
  existingOrders: string[]
): Promise<Order> {
  const orderNo = generateDocNumber("ORD", existingOrders);
  const subtotal = input.items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  const totalAmount = Math.max(0, subtotal - input.discount + input.delivery_charge);
  const advancePaid = Math.min(totalAmount, Math.max(0, input.advance_paid));
  const dueAmount = Math.max(0, totalAmount - advancePaid);

  if (getDataMode() === "preview") {
    const db = readPreview();
    const now = new Date().toISOString();
    const orderId = makeId("ord");
    const order: Order = {
      id: orderId,
      order_no: orderNo,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      delivery_address: input.delivery_address,
      subtotal,
      discount: input.discount,
      delivery_charge: input.delivery_charge,
      total_amount: totalAmount,
      advance_paid: advancePaid,
      due_amount: dueAmount,
      status: input.status,
      payment_method: input.payment_method,
      notes: input.notes,
      converted_sale_id: null,
      order_date: input.order_date,
      created_at: now,
      updated_at: now,
      items: input.items.map((it) => ({
        id: makeId("oi"),
        order_id: orderId,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        cost_price: it.cost_price,
        line_total: it.quantity * it.unit_price,
      })),
    };
    db.orders = [order, ...db.orders];
    writePreview(db);
    return order;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { data: orderRow, error } = await supabase
    .from("orders")
    .insert({
      user_id: user.id,
      order_no: orderNo,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      delivery_address: input.delivery_address,
      subtotal,
      discount: input.discount,
      delivery_charge: input.delivery_charge,
      total_amount: totalAmount,
      advance_paid: advancePaid,
      due_amount: dueAmount,
      status: input.status,
      payment_method: input.payment_method,
      notes: input.notes,
      order_date: input.order_date,
    })
    .select("*")
    .single();

  if (error || !orderRow) throw new Error(error?.message ?? "Failed to create order");

  const itemPayload = input.items.map((it) => ({
    user_id: user.id,
    order_id: orderRow.id,
    product_id: it.product_id,
    product_name: it.product_name,
    quantity: it.quantity,
    unit_price: it.unit_price,
    cost_price: it.cost_price,
    line_total: it.quantity * it.unit_price,
  }));

  const { data: itemRows, error: itemErr } = await supabase
    .from("order_items")
    .insert(itemPayload)
    .select("*");

  if (itemErr) throw new Error(itemErr.message);

  return {
    ...orderRow,
    subtotal: Number(orderRow.subtotal),
    discount: Number(orderRow.discount),
    delivery_charge: Number(orderRow.delivery_charge),
    total_amount: Number(orderRow.total_amount),
    advance_paid: Number(orderRow.advance_paid),
    due_amount: Number(orderRow.due_amount),
    items: (itemRows ?? []).map((it) => ({
      id: it.id,
      order_id: it.order_id,
      product_id: it.product_id,
      product_name: it.product_name,
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
      cost_price: Number(it.cost_price),
      line_total: Number(it.line_total),
    })),
  };
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  convertedSaleId?: string | null
): Promise<void> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new Error("Order not found");
    order.status = status;
    if (convertedSaleId !== undefined) {
      order.converted_sale_id = convertedSaleId;
    }
    order.updated_at = new Date().toISOString();
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const payload: Record<string, unknown> = { status };
  if (convertedSaleId !== undefined) payload.converted_sale_id = convertedSaleId;

  const { error } = await supabase
    .from("orders")
    .update(payload)
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

export async function updateOrder(id: string, input: OrderInput): Promise<void> {
  const subtotal = input.items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  const totalAmount = Math.max(0, subtotal - input.discount + input.delivery_charge);
  const advancePaid = Math.min(totalAmount, Math.max(0, input.advance_paid));
  const dueAmount = Math.max(0, totalAmount - advancePaid);

  if (getDataMode() === "preview") {
    const db = readPreview();
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error("Order not found");
    const existing = db.orders[idx];
    db.orders[idx] = {
      ...existing,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      delivery_address: input.delivery_address,
      subtotal,
      discount: input.discount,
      delivery_charge: input.delivery_charge,
      total_amount: totalAmount,
      advance_paid: advancePaid,
      due_amount: dueAmount,
      status: input.status,
      payment_method: input.payment_method,
      notes: input.notes,
      order_date: input.order_date,
      updated_at: new Date().toISOString(),
      items: input.items.map((it) => ({
        id: makeId("oi"),
        order_id: id,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        cost_price: it.cost_price,
        line_total: it.quantity * it.unit_price,
      })),
    };
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { error } = await supabase
    .from("orders")
    .update({
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      delivery_address: input.delivery_address,
      subtotal,
      discount: input.discount,
      delivery_charge: input.delivery_charge,
      total_amount: totalAmount,
      advance_paid: advancePaid,
      due_amount: dueAmount,
      status: input.status,
      payment_method: input.payment_method,
      notes: input.notes,
      order_date: input.order_date,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  const { error: delErr } = await supabase
    .from("order_items")
    .delete()
    .eq("order_id", id)
    .eq("user_id", user.id);
  if (delErr) throw new Error(delErr.message);

  const itemPayload = input.items.map((it) => ({
    user_id: user.id,
    order_id: id,
    product_id: it.product_id,
    product_name: it.product_name,
    quantity: it.quantity,
    unit_price: it.unit_price,
    cost_price: it.cost_price,
    line_total: it.quantity * it.unit_price,
  }));

  const { error: insErr } = await supabase.from("order_items").insert(itemPayload);
  if (insErr) throw new Error(insErr.message);
}

export async function deleteOrder(id: string): Promise<void> {
  if (getDataMode() === "preview") {
    const db = readPreview();
    db.orders = db.orders.filter((o) => o.id !== id);
    writePreview(db);
    return;
  }

  const supabase = createClient();
  const user = await requireCurrentUser(supabase);
  const { error } = await supabase
    .from("orders")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

export function resetPreviewData(): void {
  if (getDataMode() !== "preview") return;
  writePreview(buildInitialPreviewDataset());
}
