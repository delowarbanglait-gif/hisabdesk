import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, SUPER_ADMIN_EMAIL } from "@/lib/supabase/config";
import { DEFAULT_APP_SETTINGS } from "@/lib/theme";
import type {
  ActivityAction,
  ActivityLog,
  AdminUserRecords,
  AdminUserSummary,
  AppThemeSettings,
  CustomFontEntry,
} from "@/lib/types";
import { getDataMode, loadAllData } from "./store";

const SETTINGS_STORAGE_KEY = "hisabdesk_app_settings_v1";

function readPreviewSettings(): AppThemeSettings {
  if (typeof window === "undefined") return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppThemeSettings>;
    return {
      theme_color: parsed.theme_color || DEFAULT_APP_SETTINGS.theme_color,
      font_family: parsed.font_family || DEFAULT_APP_SETTINGS.font_family,
      font_url: parsed.font_url || "",
      available_fonts: Array.isArray(parsed.available_fonts) ? parsed.available_fonts : [],
      updated_at: parsed.updated_at,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function writePreviewSettings(settings: AppThemeSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchAppSettings(): Promise<AppThemeSettings> {
  if (getDataMode() === "preview") {
    return readPreviewSettings();
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("theme_color, font_family, font_url, available_fonts, updated_at")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) return DEFAULT_APP_SETTINGS;
    return {
      theme_color: data.theme_color || DEFAULT_APP_SETTINGS.theme_color,
      font_family: data.font_family || DEFAULT_APP_SETTINGS.font_family,
      font_url: data.font_url || "",
      available_fonts: Array.isArray(data.available_fonts)
        ? (data.available_fonts as CustomFontEntry[])
        : [],
      updated_at: data.updated_at,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(
  updates: Partial<AppThemeSettings>
): Promise<AppThemeSettings> {
  if (getDataMode() === "preview") {
    const current = readPreviewSettings();
    const next: AppThemeSettings = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    writePreviewSettings(next);
    return next;
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("app_settings")
    .upsert({
      id: 1,
      theme_color: updates.theme_color ?? DEFAULT_APP_SETTINGS.theme_color,
      font_family: updates.font_family ?? DEFAULT_APP_SETTINGS.font_family,
      font_url: updates.font_url ?? "",
      available_fonts: updates.available_fonts ?? [],
      updated_by: user?.id ?? null,
    })
    .select("theme_color, font_family, font_url, available_fonts, updated_at")
    .single();

  if (error) throw new Error(error.message);
  return {
    theme_color: data.theme_color,
    font_family: data.font_family,
    font_url: data.font_url || "",
    available_fonts: Array.isArray(data.available_fonts)
      ? (data.available_fonts as CustomFontEntry[])
      : [],
    updated_at: data.updated_at,
  };
}

export async function uploadCustomFont(
  file: File,
  displayName: string
): Promise<CustomFontEntry> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".woff2")) {
    throw new Error("Only .woff2 font files are allowed.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Font file must be 5MB or smaller.");
  }
  const cleanName = displayName.replace(/[^a-zA-Z0-9\s\-_]/g, "").trim();
  if (!cleanName) {
    throw new Error("Please enter a valid font name.");
  }

  if (getDataMode() === "preview") {
    const objectUrl = URL.createObjectURL(file);
    return {
      name: cleanName,
      url: objectUrl,
      uploaded_at: new Date().toISOString(),
    };
  }

  const supabase = createClient();
  const slug = cleanName.toLowerCase().replace(/\s+/g, "-");
  const path = `${slug}-${Date.now()}.woff2`;

  const { error } = await supabase.storage.from("app-fonts").upload(path, file, {
    contentType: "font/woff2",
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from("app-fonts").getPublicUrl(path);
  return {
    name: cleanName,
    url: data.publicUrl,
    uploaded_at: new Date().toISOString(),
  };
}

export async function recordLoginActivity(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = createClient();
    await supabase.rpc("log_auth_login");
  } catch {
    // Non-blocking audit call
  }
}

export async function fetchAdminUsers(): Promise<AdminUserSummary[]> {
  if (getDataMode() === "preview") {
    const data = await loadAllData();
    return [
      {
        id: "preview-user",
        email: "preview@hisabdesk.local",
        signup_date: new Date(Date.now() - 10 * 86400000).toISOString(),
        last_login: new Date().toISOString(),
        business_name: data.profile.business_name,
        owner_name: data.profile.owner_name,
        phone: data.profile.phone,
        address: data.profile.address,
      },
      {
        id: "preview-admin",
        email: SUPER_ADMIN_EMAIL,
        signup_date: new Date(Date.now() - 30 * 86400000).toISOString(),
        last_login: new Date().toISOString(),
        business_name: "Bangla IT HQ",
        owner_name: "Super Admin",
        phone: "01711061202",
        address: "Dhaka, Bangladesh",
      },
    ];
  }

  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminUserSummary[];
}

export async function fetchAdminUserRecords(
  userId: string,
  fromDate: string,
  toDate: string
): Promise<AdminUserRecords> {
  if (getDataMode() === "preview") {
    const all = await loadAllData();
    if (userId !== "preview-user") {
      return { products: [], sales: [], expenses: [], orders: [] };
    }
    const inRange = (d: string) =>
      (!fromDate || d.slice(0, 10) >= fromDate) &&
      (!toDate || d.slice(0, 10) <= toDate);

    return {
      products: all.products.filter((p) => inRange(p.created_at)),
      sales: all.sales.filter((s) => inRange(s.sale_date)),
      expenses: all.expenses.filter((e) => inRange(e.expense_date)),
      orders: all.orders.filter((o) => inRange(o.order_date)),
    };
  }

  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_get_user_records", {
    p_user_id: userId,
    p_from: fromDate || null,
    p_to: toDate || null,
  });
  if (error) throw new Error(error.message);

  const payload = (data ?? {}) as Partial<AdminUserRecords>;
  const num = (v: unknown) => Number(v ?? 0);

  return {
    products: (payload.products ?? []).map((p) => ({
      ...p,
      cost_price: num(p.cost_price),
      selling_price: num(p.selling_price),
      stock_qty: num(p.stock_qty),
      low_stock_threshold: num(p.low_stock_threshold),
    })),
    sales: (payload.sales ?? []).map((s) => ({
      ...s,
      subtotal: num(s.subtotal),
      discount: num(s.discount),
      delivery_charge: num(s.delivery_charge),
      total_amount: num(s.total_amount),
      cost_total: num(s.cost_total),
      profit_total: num(s.profit_total),
      paid_amount: num(s.paid_amount),
      due_amount: num(s.due_amount),
      items: s.items ?? [],
    })),
    expenses: (payload.expenses ?? []).map((e) => ({
      ...e,
      amount: num(e.amount),
    })),
    orders: (payload.orders ?? []).map((o) => ({
      ...o,
      subtotal: num(o.subtotal),
      discount: num(o.discount),
      delivery_charge: num(o.delivery_charge),
      total_amount: num(o.total_amount),
      advance_paid: num(o.advance_paid),
      due_amount: num(o.due_amount),
      items: o.items ?? [],
    })),
  };
}

export async function fetchActivityLogs(filters: {
  action?: ActivityAction | "all";
  table?: string;
  email?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<ActivityLog[]> {
  if (getDataMode() === "preview") {
    const now = Date.now();
    const mock: ActivityLog[] = [
      {
        id: "log-1",
        user_id: "preview-admin",
        actor_email: SUPER_ADMIN_EMAIL,
        action: "login",
        table_name: "auth.sessions",
        record_id: "preview-admin",
        old_values: null,
        new_values: { event: "sign_in" },
        created_at: new Date(now - 5 * 60000).toISOString(),
      },
      {
        id: "log-2",
        user_id: "preview-user",
        actor_email: "preview@hisabdesk.local",
        action: "create",
        table_name: "sales",
        record_id: "sale-1",
        old_values: null,
        new_values: { invoice_no: "INV-261222-001", total_amount: 3260 },
        created_at: new Date(now - 30 * 60000).toISOString(),
      },
      {
        id: "log-3",
        user_id: "preview-user",
        actor_email: "preview@hisabdesk.local",
        action: "update",
        table_name: "products",
        record_id: "prod-3",
        old_values: { stock_qty: 16 },
        new_values: { stock_qty: 14 },
        created_at: new Date(now - 31 * 60000).toISOString(),
      },
    ];
    return mock.filter((row) => {
      if (filters.action && filters.action !== "all" && row.action !== filters.action) return false;
      if (filters.table && filters.table !== "all" && row.table_name !== filters.table) return false;
      if (filters.email && !row.actor_email.toLowerCase().includes(filters.email.toLowerCase())) return false;
      const d = row.created_at.slice(0, 10);
      if (filters.fromDate && d < filters.fromDate) return false;
      if (filters.toDate && d > filters.toDate) return false;
      return true;
    });
  }

  const supabase = createClient();
  let query = supabase
    .from("activity_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filters.action && filters.action !== "all") {
    query = query.eq("action", filters.action);
  }
  if (filters.table && filters.table !== "all") {
    query = query.eq("table_name", filters.table);
  }
  if (filters.email?.trim()) {
    query = query.ilike("actor_email", `%${filters.email.trim()}%`);
  }
  if (filters.fromDate) {
    query = query.gte("created_at", `${filters.fromDate}T00:00:00Z`);
  }
  if (filters.toDate) {
    query = query.lte("created_at", `${filters.toDate}T23:59:59Z`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as ActivityLog[];
}
