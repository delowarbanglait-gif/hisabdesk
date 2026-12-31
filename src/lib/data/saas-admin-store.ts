import { createClient } from "@/lib/supabase/client";
import { SUPER_ADMIN_EMAIL } from "@/lib/supabase/config";
import type {
  AdminPermission,
  AdminRole,
  AdminRoleRecord,
  BillingCycle,
  PlatformInvoice,
  PlatformInvoiceStatus,
  PlatformPayment,
  PlatformPaymentMethod,
  PlatformPaymentStatus,
  PlatformSettings,
  SaasBusinessSummary,
  SaasSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
  TenantAccountStatus,
  TenantPosOverview,
} from "@/lib/types";
import { getDataMode, loadAllData } from "./store";

const SAAS_PREVIEW_KEY = "hisabdesk_saas_admin_preview_v1";

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platform_name: "HisabDesk",
  platform_tagline: "SaaS Billing & POS Platform",
  platform_logo_url: "/icons/icon-192.png",
  default_currency: "BDT",
  support_email: SUPER_ADMIN_EMAIL,
  support_phone: "01711061202",
  payment_methods: [
    { code: "bkash", label: "bKash", enabled: true, instructions: "Merchant: 017XX-XXXXXX" },
    { code: "nagad", label: "Nagad", enabled: true, instructions: "Merchant: 018XX-XXXXXX" },
    { code: "rocket", label: "Rocket", enabled: false, instructions: "" },
    { code: "bank", label: "Bank Transfer", enabled: true, instructions: "City Bank · A/C 1402XXXXXX" },
    { code: "card", label: "Card", enabled: false, instructions: "" },
    { code: "cash", label: "Cash / Manual", enabled: true, instructions: "Record verified cash payment" },
  ],
  notification_templates: {
    renewal_reminder:
      "Hello {{business_name}}, your {{plan_name}} plan renews on {{expiry_date}}. Amount: {{amount}}.",
    expiry_notice:
      "Hello {{business_name}}, your {{plan_name}} subscription expired on {{expiry_date}}. Please renew to keep full access.",
    payment_receipt:
      "Payment received for {{invoice_no}}. Amount: {{amount}}. Thank you for choosing {{platform_name}}.",
  },
  email_settings: {
    sender_name: "HisabDesk Billing",
    sender_email: "billing@hisabdesk.local",
    smtp_host: "",
    smtp_port: 587,
    enabled: false,
  },
  allow_new_signups: true,
  maintenance_mode: false,
  maintenance_message:
    "We are performing scheduled maintenance. Please check back shortly.",
};

interface SaasPreviewState {
  plans: SubscriptionPlan[];
  businesses: SaasBusinessSummary[];
  subscriptions: SaasSubscription[];
  invoices: PlatformInvoice[];
  payments: PlatformPayment[];
  admins: AdminRoleRecord[];
  settings: PlatformSettings;
}

function isoDaysFromNow(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString();
}

function dateDaysFromNow(days: number): string {
  return isoDaysFromNow(days).slice(0, 10);
}

function makePreviewSeed(): SaasPreviewState {
  const plans: SubscriptionPlan[] = [
    {
      id: "plan-free",
      slug: "free",
      name: "Free",
      description: "Essential POS for getting started",
      price_monthly: 0,
      price_yearly: 0,
      price_custom: null,
      currency: "BDT",
      trial_days: 0,
      is_active: true,
      sort_order: 1,
      limits: {
        max_products: 25,
        max_monthly_sales: 100,
        max_users: 1,
        whatsapp_invoice: true,
        reports_export: false,
        custom_branding: false,
        priority_support: false,
      },
      features: [
        "Up to 25 products",
        "100 sales/month",
        "A6 / 80mm invoices",
        "WhatsApp sharing",
      ],
    },
    {
      id: "plan-basic",
      slug: "basic",
      name: "Basic",
      description: "Ideal for small retail shops",
      price_monthly: 490,
      price_yearly: 4900,
      price_custom: null,
      currency: "BDT",
      trial_days: 14,
      is_active: true,
      sort_order: 2,
      limits: {
        max_products: 200,
        max_monthly_sales: 1000,
        max_users: 2,
        whatsapp_invoice: true,
        reports_export: true,
        custom_branding: false,
        priority_support: false,
      },
      features: [
        "Up to 200 products",
        "1,000 sales/month",
        "CSV report export",
        "14-day free trial",
      ],
    },
    {
      id: "plan-standard",
      slug: "standard",
      name: "Standard",
      description: "Growing shops & online sellers",
      price_monthly: 990,
      price_yearly: 9900,
      price_custom: null,
      currency: "BDT",
      trial_days: 14,
      is_active: true,
      sort_order: 3,
      limits: {
        max_products: 1000,
        max_monthly_sales: 5000,
        max_users: 5,
        whatsapp_invoice: true,
        reports_export: true,
        custom_branding: true,
        priority_support: false,
      },
      features: [
        "Up to 1,000 products",
        "5,000 sales/month",
        "Custom shop logo & footer",
        "Order management",
      ],
    },
    {
      id: "plan-pro",
      slug: "professional",
      name: "Professional",
      description: "High-volume multi-staff businesses",
      price_monthly: 1990,
      price_yearly: 19900,
      price_custom: null,
      currency: "BDT",
      trial_days: 14,
      is_active: true,
      sort_order: 4,
      limits: {
        max_products: 5000,
        max_monthly_sales: 25000,
        max_users: 15,
        whatsapp_invoice: true,
        reports_export: true,
        custom_branding: true,
        priority_support: true,
      },
      features: [
        "Up to 5,000 products",
        "25,000 sales/month",
        "Priority support",
        "Full analytics & exports",
      ],
    },
    {
      id: "plan-ent",
      slug: "enterprise",
      name: "Enterprise",
      description: "Custom scale & dedicated onboarding",
      price_monthly: 4990,
      price_yearly: 49900,
      price_custom: 0,
      currency: "BDT",
      trial_days: 30,
      is_active: true,
      sort_order: 5,
      limits: {
        max_products: -1,
        max_monthly_sales: -1,
        max_users: -1,
        whatsapp_invoice: true,
        reports_export: true,
        custom_branding: true,
        priority_support: true,
      },
      features: [
        "Unlimited products & sales",
        "Unlimited staff",
        "Custom SLA & pricing",
        "Dedicated onboarding",
      ],
    },
  ];

  const businesses: SaasBusinessSummary[] = [
    {
      id: "tenant-1",
      email: "greenmart@example.com",
      signup_date: isoDaysFromNow(-120),
      last_login: isoDaysFromNow(-1),
      business_name: "GreenMart BD",
      owner_name: "Tanvir Hossain",
      phone: "01711223344",
      address: "Mirpur 10, Dhaka",
      account_status: "active",
      status_reason: "",
      suspended_at: null,
      blocked_at: null,
      products_count: 148,
      sales_count: 612,
      expenses_count: 84,
      orders_count: 194,
      total_pos_sales: 845200,
      subscription: {
        id: "sub-1",
        plan_id: "plan-pro",
        plan_name: "Professional",
        plan_slug: "professional",
        billing_cycle: "monthly",
        status: "active",
        price_amount: 1990,
        current_period_end: isoDaysFromNow(18),
        trial_ends_at: null,
      },
    },
    {
      id: "tenant-2",
      email: "dhakafashion@example.com",
      signup_date: isoDaysFromNow(-75),
      last_login: isoDaysFromNow(-2),
      business_name: "Dhaka Fashion House",
      owner_name: "Nusrat Jahan",
      phone: "01819334455",
      address: "Uttara Sector 7, Dhaka",
      account_status: "active",
      status_reason: "",
      suspended_at: null,
      blocked_at: null,
      products_count: 86,
      sales_count: 304,
      expenses_count: 42,
      orders_count: 121,
      total_pos_sales: 512400,
      subscription: {
        id: "sub-2",
        plan_id: "plan-standard",
        plan_name: "Standard",
        plan_slug: "standard",
        billing_cycle: "yearly",
        status: "active",
        price_amount: 9900,
        current_period_end: isoDaysFromNow(289),
        trial_ends_at: null,
      },
    },
    {
      id: "tenant-3",
      email: "ctgtech@example.com",
      signup_date: isoDaysFromNow(-9),
      last_login: isoDaysFromNow(0),
      business_name: "CTG Gadget Zone",
      owner_name: "Rafiqul Islam",
      phone: "01911556677",
      address: "GEC Circle, Chattogram",
      account_status: "active",
      status_reason: "",
      suspended_at: null,
      blocked_at: null,
      products_count: 34,
      sales_count: 48,
      expenses_count: 9,
      orders_count: 17,
      total_pos_sales: 138500,
      subscription: {
        id: "sub-3",
        plan_id: "plan-basic",
        plan_name: "Basic",
        plan_slug: "basic",
        billing_cycle: "monthly",
        status: "trialing",
        price_amount: 490,
        current_period_end: isoDaysFromNow(5),
        trial_ends_at: isoDaysFromNow(5),
      },
    },
    {
      id: "tenant-4",
      email: "sylhetorganic@example.com",
      signup_date: isoDaysFromNow(-95),
      last_login: isoDaysFromNow(-14),
      business_name: "Sylhet Organic Mart",
      owner_name: "Kamrul Hasan",
      phone: "01677889900",
      address: "Zindabazar, Sylhet",
      account_status: "suspended",
      status_reason: "Overdue invoice #HD-INV-1003",
      suspended_at: isoDaysFromNow(-6),
      blocked_at: null,
      products_count: 59,
      sales_count: 192,
      expenses_count: 31,
      orders_count: 44,
      total_pos_sales: 214900,
      subscription: {
        id: "sub-4",
        plan_id: "plan-standard",
        plan_name: "Standard",
        plan_slug: "standard",
        billing_cycle: "monthly",
        status: "expired",
        price_amount: 990,
        current_period_end: isoDaysFromNow(-12),
        trial_ends_at: null,
      },
    },
    {
      id: "tenant-5",
      email: "bismillahstore@example.com",
      signup_date: isoDaysFromNow(-16),
      last_login: isoDaysFromNow(-3),
      business_name: "Bismillah General Store",
      owner_name: "Abdul Karim",
      phone: "01521443322",
      address: "Station Road, Bogura",
      account_status: "active",
      status_reason: "",
      suspended_at: null,
      blocked_at: null,
      products_count: 22,
      sales_count: 71,
      expenses_count: 11,
      orders_count: 8,
      total_pos_sales: 68400,
      subscription: {
        id: "sub-5",
        plan_id: "plan-free",
        plan_name: "Free",
        plan_slug: "free",
        billing_cycle: "monthly",
        status: "active",
        price_amount: 0,
        current_period_end: isoDaysFromNow(300),
        trial_ends_at: null,
      },
    },
    {
      id: "tenant-6",
      email: "apexpharma@example.com",
      signup_date: isoDaysFromNow(-190),
      last_login: isoDaysFromNow(0),
      business_name: "Apex Care Distribution",
      owner_name: "Mahmudur Rahman",
      phone: "01715009988",
      address: "Dhanmondi 27, Dhaka",
      account_status: "active",
      status_reason: "",
      suspended_at: null,
      blocked_at: null,
      products_count: 420,
      sales_count: 1842,
      expenses_count: 215,
      orders_count: 503,
      total_pos_sales: 3420000,
      subscription: {
        id: "sub-6",
        plan_id: "plan-ent",
        plan_name: "Enterprise",
        plan_slug: "enterprise",
        billing_cycle: "monthly",
        status: "active",
        price_amount: 4990,
        current_period_end: isoDaysFromNow(24),
        trial_ends_at: null,
      },
    },
  ];

  const subscriptions: SaasSubscription[] = businesses.map((b) => ({
    id: b.subscription!.id,
    tenant_id: b.id,
    tenant_name: b.business_name,
    tenant_email: b.email,
    plan_id: b.subscription!.plan_id,
    plan_name: b.subscription!.plan_name,
    plan_slug: b.subscription!.plan_slug,
    billing_cycle: b.subscription!.billing_cycle,
    status: b.subscription!.status,
    price_amount: b.subscription!.price_amount,
    currency: "BDT",
    trial_ends_at: b.subscription!.trial_ends_at,
    current_period_start: isoDaysFromNow(-30),
    current_period_end: b.subscription!.current_period_end,
    auto_renew: b.subscription!.status !== "expired",
    cancel_at_period_end: false,
    cancelled_at: null,
    renewal_notice_sent_at: null,
    notes: "",
  }));

  const invoices: PlatformInvoice[] = [
    {
      id: "pinv-1",
      invoice_no: "HD-SUB-1001",
      tenant_id: "tenant-1",
      tenant_name: "GreenMart BD",
      tenant_email: "greenmart@example.com",
      subscription_id: "sub-1",
      plan_name: "Professional (Monthly)",
      billing_period_start: dateDaysFromNow(-12),
      billing_period_end: dateDaysFromNow(18),
      subtotal: 1990,
      discount: 0,
      tax: 0,
      total_amount: 1990,
      paid_amount: 1990,
      due_amount: 0,
      currency: "BDT",
      status: "paid",
      due_date: dateDaysFromNow(-7),
      issued_at: isoDaysFromNow(-12),
      paid_at: isoDaysFromNow(-11),
      notes: "",
    },
    {
      id: "pinv-2",
      invoice_no: "HD-SUB-1002",
      tenant_id: "tenant-2",
      tenant_name: "Dhaka Fashion House",
      tenant_email: "dhakafashion@example.com",
      subscription_id: "sub-2",
      plan_name: "Standard (Yearly)",
      billing_period_start: dateDaysFromNow(-76),
      billing_period_end: dateDaysFromNow(289),
      subtotal: 9900,
      discount: 0,
      tax: 0,
      total_amount: 9900,
      paid_amount: 9900,
      due_amount: 0,
      currency: "BDT",
      status: "paid",
      due_date: dateDaysFromNow(-70),
      issued_at: isoDaysFromNow(-76),
      paid_at: isoDaysFromNow(-74),
      notes: "Annual discount applied",
    },
    {
      id: "pinv-3",
      invoice_no: "HD-SUB-1003",
      tenant_id: "tenant-4",
      tenant_name: "Sylhet Organic Mart",
      tenant_email: "sylhetorganic@example.com",
      subscription_id: "sub-4",
      plan_name: "Standard (Monthly)",
      billing_period_start: dateDaysFromNow(-42),
      billing_period_end: dateDaysFromNow(-12),
      subtotal: 990,
      discount: 0,
      tax: 0,
      total_amount: 990,
      paid_amount: 0,
      due_amount: 990,
      currency: "BDT",
      status: "unpaid",
      due_date: dateDaysFromNow(-12),
      issued_at: isoDaysFromNow(-42),
      paid_at: null,
      notes: "Renewal overdue",
    },
    {
      id: "pinv-4",
      invoice_no: "HD-SUB-1004",
      tenant_id: "tenant-6",
      tenant_name: "Apex Care Distribution",
      tenant_email: "apexpharma@example.com",
      subscription_id: "sub-6",
      plan_name: "Enterprise (Monthly)",
      billing_period_start: dateDaysFromNow(-6),
      billing_period_end: dateDaysFromNow(24),
      subtotal: 4990,
      discount: 0,
      tax: 0,
      total_amount: 4990,
      paid_amount: 4990,
      due_amount: 0,
      currency: "BDT",
      status: "paid",
      due_date: dateDaysFromNow(-1),
      issued_at: isoDaysFromNow(-6),
      paid_at: isoDaysFromNow(-5),
      notes: "",
    },
    {
      id: "pinv-5",
      invoice_no: "HD-SUB-1005",
      tenant_id: "tenant-3",
      tenant_name: "CTG Gadget Zone",
      tenant_email: "ctgtech@example.com",
      subscription_id: "sub-3",
      plan_name: "Basic (Monthly)",
      billing_period_start: dateDaysFromNow(5),
      billing_period_end: dateDaysFromNow(35),
      subtotal: 490,
      discount: 0,
      tax: 0,
      total_amount: 490,
      paid_amount: 0,
      due_amount: 490,
      currency: "BDT",
      status: "pending",
      due_date: dateDaysFromNow(5),
      issued_at: isoDaysFromNow(-1),
      paid_at: null,
      notes: "Awaiting bKash verification",
    },
  ];

  const payments: PlatformPayment[] = [
    {
      id: "ppay-1",
      invoice_id: "pinv-1",
      invoice_no: "HD-SUB-1001",
      tenant_id: "tenant-1",
      tenant_name: "GreenMart BD",
      tenant_email: "greenmart@example.com",
      amount: 1990,
      currency: "BDT",
      method: "bkash",
      reference_no: "BKX9K2L81P",
      status: "paid",
      verified_by: SUPER_ADMIN_EMAIL,
      verified_at: isoDaysFromNow(-11),
      refund_reason: "",
      refunded_at: null,
      notes: "Auto verified",
      paid_at: isoDaysFromNow(-11),
    },
    {
      id: "ppay-2",
      invoice_id: "pinv-2",
      invoice_no: "HD-SUB-1002",
      tenant_id: "tenant-2",
      tenant_name: "Dhaka Fashion House",
      tenant_email: "dhakafashion@example.com",
      amount: 9900,
      currency: "BDT",
      method: "bank",
      reference_no: "CB-2026-88412",
      status: "paid",
      verified_by: SUPER_ADMIN_EMAIL,
      verified_at: isoDaysFromNow(-74),
      refund_reason: "",
      refunded_at: null,
      notes: "Bank deposit slip checked",
      paid_at: isoDaysFromNow(-74),
    },
    {
      id: "ppay-3",
      invoice_id: "pinv-4",
      invoice_no: "HD-SUB-1004",
      tenant_id: "tenant-6",
      tenant_name: "Apex Care Distribution",
      tenant_email: "apexpharma@example.com",
      amount: 4990,
      currency: "BDT",
      method: "nagad",
      reference_no: "NGD773109AB",
      status: "paid",
      verified_by: SUPER_ADMIN_EMAIL,
      verified_at: isoDaysFromNow(-5),
      refund_reason: "",
      refunded_at: null,
      notes: "",
      paid_at: isoDaysFromNow(-5),
    },
    {
      id: "ppay-4",
      invoice_id: "pinv-5",
      invoice_no: "HD-SUB-1005",
      tenant_id: "tenant-3",
      tenant_name: "CTG Gadget Zone",
      tenant_email: "ctgtech@example.com",
      amount: 490,
      currency: "BDT",
      method: "bkash",
      reference_no: "BKX4M9012Z",
      status: "pending",
      verified_by: null,
      verified_at: null,
      refund_reason: "",
      refunded_at: null,
      notes: "Submitted by owner",
      paid_at: isoDaysFromNow(-1),
    },
  ];

  const admins: AdminRoleRecord[] = [
    {
      id: "adm-1",
      user_id: "preview-admin",
      email: SUPER_ADMIN_EMAIL,
      display_name: "Primary Super Admin",
      role: "super_admin",
      permissions: [
        "overview",
        "businesses",
        "owners",
        "subscriptions",
        "plans",
        "payments",
        "invoices",
        "revenue",
        "pos_overview",
        "admin_users",
        "logs",
        "settings",
      ],
      is_active: true,
      created_at: isoDaysFromNow(-180),
    },
    {
      id: "adm-2",
      user_id: null,
      email: "billing@hisabdesk.local",
      display_name: "Finance Officer",
      role: "billing_admin",
      permissions: ["overview", "payments", "invoices", "revenue", "subscriptions"],
      is_active: true,
      created_at: isoDaysFromNow(-40),
    },
  ];

  return {
    plans,
    businesses,
    subscriptions,
    invoices,
    payments,
    admins,
    settings: DEFAULT_PLATFORM_SETTINGS,
  };
}

function readPreviewState(): SaasPreviewState {
  if (typeof window === "undefined") return makePreviewSeed();
  try {
    const raw = window.localStorage.getItem(SAAS_PREVIEW_KEY);
    if (!raw) {
      const seed = makePreviewSeed();
      window.localStorage.setItem(SAAS_PREVIEW_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as SaasPreviewState;
  } catch {
    return makePreviewSeed();
  }
}

function writePreviewState(state: SaasPreviewState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAAS_PREVIEW_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

// ============================================================================
// PLANS
// ============================================================================
export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  if (getDataMode() === "preview") {
    return [...readPreviewState().plans].sort((a, b) => a.sort_order - b.sort_order);
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from("subscription_plans")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    ...p,
    price_monthly: Number(p.price_monthly ?? 0),
    price_yearly: Number(p.price_yearly ?? 0),
    price_custom: p.price_custom === null ? null : Number(p.price_custom),
    features: Array.isArray(p.features) ? p.features : [],
  })) as SubscriptionPlan[];
}

export async function upsertSubscriptionPlan(
  plan: Omit<SubscriptionPlan, "id"> & { id?: string }
): Promise<SubscriptionPlan> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const record: SubscriptionPlan = {
      ...plan,
      id: plan.id || makeId("plan"),
      updated_at: new Date().toISOString(),
    };
    const idx = state.plans.findIndex((p) => p.id === record.id);
    if (idx >= 0) state.plans[idx] = record;
    else state.plans.push(record);
    writePreviewState(state);
    return record;
  }

  const supabase = createClient();
  const payload = {
    ...(plan.id ? { id: plan.id } : {}),
    slug: plan.slug,
    name: plan.name,
    description: plan.description,
    price_monthly: plan.price_monthly,
    price_yearly: plan.price_yearly,
    price_custom: plan.price_custom,
    currency: plan.currency,
    trial_days: plan.trial_days,
    is_active: plan.is_active,
    sort_order: plan.sort_order,
    limits: plan.limits,
    features: plan.features,
  };
  const { data, error } = await supabase
    .from("subscription_plans")
    .upsert(payload)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as SubscriptionPlan;
}

// ============================================================================
// BUSINESSES / TENANTS
// ============================================================================
export async function fetchSaasBusinesses(): Promise<SaasBusinessSummary[]> {
  if (getDataMode() === "preview") {
    return readPreviewState().businesses;
  }
  const supabase = createClient();
  const { data, error } = await supabase.rpc("saas_list_businesses");
  if (error) throw new Error(error.message);
  return ((data ?? []) as SaasBusinessSummary[]).map((b) => ({
    ...b,
    products_count: Number(b.products_count ?? 0),
    sales_count: Number(b.sales_count ?? 0),
    expenses_count: Number(b.expenses_count ?? 0),
    orders_count: Number(b.orders_count ?? 0),
    total_pos_sales: Number(b.total_pos_sales ?? 0),
  }));
}

export async function updateBusinessStatus(
  tenantId: string,
  status: TenantAccountStatus,
  reason = ""
): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    state.businesses = state.businesses.map((b) =>
      b.id === tenantId
        ? {
            ...b,
            account_status: status,
            status_reason: reason,
            suspended_at: status === "suspended" ? new Date().toISOString() : null,
            blocked_at: status === "blocked" ? new Date().toISOString() : null,
          }
        : b
    );
    writePreviewState(state);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase.rpc("saas_update_business_status", {
    p_tenant_id: tenantId,
    p_status: status,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
}

export async function deleteBusinessTenant(tenantId: string): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    state.businesses = state.businesses.filter((b) => b.id !== tenantId);
    state.subscriptions = state.subscriptions.filter((s) => s.tenant_id !== tenantId);
    state.invoices = state.invoices.filter((i) => i.tenant_id !== tenantId);
    state.payments = state.payments.filter((p) => p.tenant_id !== tenantId);
    writePreviewState(state);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase.rpc("saas_delete_business", {
    p_tenant_id: tenantId,
  });
  if (error) throw new Error(error.message);
}

// ============================================================================
// SUBSCRIPTIONS
// ============================================================================
export async function fetchSaasSubscriptions(): Promise<SaasSubscription[]> {
  if (getDataMode() === "preview") {
    return readPreviewState().subscriptions;
  }
  const supabase = createClient();
  const [subsRes, bizRes] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("*, plan:subscription_plans(name, slug)")
      .order("created_at", { ascending: false }),
    supabase.rpc("saas_list_businesses"),
  ]);
  if (subsRes.error) throw new Error(subsRes.error.message);
  const bizMap = new Map<string, SaasBusinessSummary>();
  for (const b of (bizRes.data ?? []) as SaasBusinessSummary[]) {
    bizMap.set(b.id, b);
  }
  return (subsRes.data ?? []).map((s: Record<string, unknown>) => {
    const tenant = bizMap.get(String(s.tenant_id));
    const plan = (s.plan ?? {}) as { name?: string; slug?: string };
    return {
      id: String(s.id),
      tenant_id: String(s.tenant_id),
      tenant_name: tenant?.business_name ?? "Business",
      tenant_email: tenant?.email ?? "",
      plan_id: s.plan_id ? String(s.plan_id) : null,
      plan_name: plan.name ?? "Free",
      plan_slug: plan.slug ?? "free",
      billing_cycle: s.billing_cycle as BillingCycle,
      status: s.status as SubscriptionStatus,
      price_amount: Number(s.price_amount ?? 0),
      currency: String(s.currency ?? "BDT"),
      trial_ends_at: s.trial_ends_at ? String(s.trial_ends_at) : null,
      current_period_start: String(s.current_period_start),
      current_period_end: String(s.current_period_end),
      auto_renew: Boolean(s.auto_renew),
      cancel_at_period_end: Boolean(s.cancel_at_period_end),
      cancelled_at: s.cancelled_at ? String(s.cancelled_at) : null,
      renewal_notice_sent_at: s.renewal_notice_sent_at
        ? String(s.renewal_notice_sent_at)
        : null,
      notes: String(s.notes ?? ""),
      created_at: s.created_at ? String(s.created_at) : undefined,
    };
  });
}

export async function saveSubscription(input: {
  id?: string;
  tenant_id: string;
  plan_id: string;
  billing_cycle: BillingCycle;
  status: SubscriptionStatus;
  price_amount: number;
  current_period_end: string;
  trial_ends_at?: string | null;
  notes?: string;
  renewal_notice_sent_at?: string | null;
}): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const plan = state.plans.find((p) => p.id === input.plan_id);
    const biz = state.businesses.find((b) => b.id === input.tenant_id);
    const record: SaasSubscription = {
      id: input.id || makeId("sub"),
      tenant_id: input.tenant_id,
      tenant_name: biz?.business_name ?? "Business",
      tenant_email: biz?.email ?? "",
      plan_id: input.plan_id,
      plan_name: plan?.name ?? "Plan",
      plan_slug: plan?.slug ?? "custom",
      billing_cycle: input.billing_cycle,
      status: input.status,
      price_amount: input.price_amount,
      currency: state.settings.default_currency || "BDT",
      trial_ends_at: input.trial_ends_at ?? null,
      current_period_start: new Date().toISOString(),
      current_period_end: input.current_period_end,
      auto_renew: input.status === "active" || input.status === "trialing",
      cancel_at_period_end: input.status === "cancelled",
      cancelled_at: input.status === "cancelled" ? new Date().toISOString() : null,
      renewal_notice_sent_at: input.renewal_notice_sent_at ?? null,
      notes: input.notes ?? "",
    };
    const idx = state.subscriptions.findIndex(
      (s) => s.id === record.id || (!input.id && s.tenant_id === input.tenant_id)
    );
    if (idx >= 0) state.subscriptions[idx] = { ...state.subscriptions[idx], ...record };
    else state.subscriptions.unshift(record);

    if (biz) {
      biz.subscription = {
        id: record.id,
        plan_id: record.plan_id,
        plan_name: record.plan_name,
        plan_slug: record.plan_slug,
        billing_cycle: record.billing_cycle,
        status: record.status,
        price_amount: record.price_amount,
        current_period_end: record.current_period_end,
        trial_ends_at: record.trial_ends_at,
      };
    }
    writePreviewState(state);
    return;
  }

  const supabase = createClient();
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    tenant_id: input.tenant_id,
    plan_id: input.plan_id,
    billing_cycle: input.billing_cycle,
    status: input.status,
    price_amount: input.price_amount,
    current_period_end: input.current_period_end,
    trial_ends_at: input.trial_ends_at ?? null,
    cancelled_at: input.status === "cancelled" ? new Date().toISOString() : null,
    notes: input.notes ?? "",
    ...(input.renewal_notice_sent_at !== undefined
      ? { renewal_notice_sent_at: input.renewal_notice_sent_at }
      : {}),
  };
  const { error } = await supabase.from("subscriptions").upsert(payload);
  if (error) throw new Error(error.message);
}

// ============================================================================
// INVOICES
// ============================================================================
export async function fetchPlatformInvoices(): Promise<PlatformInvoice[]> {
  if (getDataMode() === "preview") {
    return readPreviewState().invoices;
  }
  const supabase = createClient();
  const [invRes, bizRes] = await Promise.all([
    supabase
      .from("platform_invoices")
      .select("*")
      .order("issued_at", { ascending: false }),
    supabase.rpc("saas_list_businesses"),
  ]);
  if (invRes.error) throw new Error(invRes.error.message);
  const bizMap = new Map<string, SaasBusinessSummary>();
  for (const b of (bizRes.data ?? []) as SaasBusinessSummary[]) {
    bizMap.set(b.id, b);
  }
  return (invRes.data ?? []).map((inv: Record<string, unknown>) => {
    const b = bizMap.get(String(inv.tenant_id));
    return {
      ...inv,
      tenant_name: b?.business_name ?? "Business",
      tenant_email: b?.email ?? "",
      subtotal: Number(inv.subtotal ?? 0),
      discount: Number(inv.discount ?? 0),
      tax: Number(inv.tax ?? 0),
      total_amount: Number(inv.total_amount ?? 0),
      paid_amount: Number(inv.paid_amount ?? 0),
      due_amount: Number(inv.due_amount ?? 0),
    } as PlatformInvoice;
  });
}

export async function createPlatformInvoice(input: {
  tenant_id: string;
  plan_name: string;
  subtotal: number;
  discount: number;
  tax: number;
  due_date: string;
  status: PlatformInvoiceStatus;
  notes: string;
}): Promise<PlatformInvoice> {
  const total = Math.max(0, input.subtotal - input.discount + input.tax);
  const invoiceNo = `HD-SUB-${Date.now().toString().slice(-5)}`;
  const paid = input.status === "paid" ? total : 0;
  const due = Math.max(0, total - paid);

  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const b = state.businesses.find((x) => x.id === input.tenant_id);
    const inv: PlatformInvoice = {
      id: makeId("pinv"),
      invoice_no: invoiceNo,
      tenant_id: input.tenant_id,
      tenant_name: b?.business_name ?? "Business",
      tenant_email: b?.email ?? "",
      subscription_id: b?.subscription?.id ?? null,
      plan_name: input.plan_name,
      billing_period_start: dateDaysFromNow(0),
      billing_period_end: dateDaysFromNow(30),
      subtotal: input.subtotal,
      discount: input.discount,
      tax: input.tax,
      total_amount: total,
      paid_amount: paid,
      due_amount: due,
      currency: state.settings.default_currency || "BDT",
      status: input.status,
      due_date: input.due_date,
      issued_at: new Date().toISOString(),
      paid_at: input.status === "paid" ? new Date().toISOString() : null,
      notes: input.notes,
    };
    state.invoices.unshift(inv);
    writePreviewState(state);
    return inv;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("platform_invoices")
    .insert({
      invoice_no: invoiceNo,
      tenant_id: input.tenant_id,
      plan_name: input.plan_name,
      subtotal: input.subtotal,
      discount: input.discount,
      tax: input.tax,
      total_amount: total,
      paid_amount: paid,
      due_amount: due,
      status: input.status,
      due_date: input.due_date,
      paid_at: input.status === "paid" ? new Date().toISOString() : null,
      notes: input.notes,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as PlatformInvoice;
}

// ============================================================================
// PAYMENTS & REFUNDS
// ============================================================================
export async function fetchPlatformPayments(): Promise<PlatformPayment[]> {
  if (getDataMode() === "preview") {
    return readPreviewState().payments;
  }
  const supabase = createClient();
  const [payRes, invRes, bizRes] = await Promise.all([
    supabase
      .from("platform_payments")
      .select("*")
      .order("paid_at", { ascending: false }),
    supabase.from("platform_invoices").select("id, invoice_no"),
    supabase.rpc("saas_list_businesses"),
  ]);
  if (payRes.error) throw new Error(payRes.error.message);
  const invMap = new Map<string, string>();
  for (const inv of invRes.data ?? []) {
    invMap.set(String(inv.id), String(inv.invoice_no));
  }
  const bizMap = new Map<string, SaasBusinessSummary>();
  for (const b of (bizRes.data ?? []) as SaasBusinessSummary[]) {
    bizMap.set(b.id, b);
  }
  return (payRes.data ?? []).map((p: Record<string, unknown>) => {
    const b = bizMap.get(String(p.tenant_id));
    return {
      ...p,
      amount: Number(p.amount ?? 0),
      invoice_no: p.invoice_id ? invMap.get(String(p.invoice_id)) ?? "" : "",
      tenant_name: b?.business_name ?? "Business",
      tenant_email: b?.email ?? "",
    } as PlatformPayment;
  });
}

export async function recordManualPayment(input: {
  tenant_id: string;
  invoice_id: string | null;
  amount: number;
  method: PlatformPaymentMethod;
  reference_no: string;
  status: PlatformPaymentStatus;
  notes: string;
}): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const b = state.businesses.find((x) => x.id === input.tenant_id);
    const inv = input.invoice_id
      ? state.invoices.find((i) => i.id === input.invoice_id)
      : undefined;

    const payment: PlatformPayment = {
      id: makeId("ppay"),
      invoice_id: input.invoice_id,
      invoice_no: inv?.invoice_no ?? "",
      tenant_id: input.tenant_id,
      tenant_name: b?.business_name ?? "Business",
      tenant_email: b?.email ?? "",
      amount: input.amount,
      currency: state.settings.default_currency || "BDT",
      method: input.method,
      reference_no: input.reference_no,
      status: input.status,
      verified_by: input.status === "paid" ? SUPER_ADMIN_EMAIL : null,
      verified_at: input.status === "paid" ? new Date().toISOString() : null,
      refund_reason: "",
      refunded_at: null,
      notes: input.notes,
      paid_at: new Date().toISOString(),
    };
    state.payments.unshift(payment);

    if (inv && input.status === "paid") {
      inv.paid_amount = Math.min(inv.total_amount, inv.paid_amount + input.amount);
      inv.due_amount = Math.max(0, inv.total_amount - inv.paid_amount);
      if (inv.due_amount <= 0) {
        inv.status = "paid";
        inv.paid_at = new Date().toISOString();
      }
    }
    writePreviewState(state);
    return;
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("platform_payments").insert({
    tenant_id: input.tenant_id,
    invoice_id: input.invoice_id || null,
    amount: input.amount,
    method: input.method,
    reference_no: input.reference_no,
    status: input.status,
    verified_by: input.status === "paid" ? user?.id ?? null : null,
    verified_at: input.status === "paid" ? new Date().toISOString() : null,
    notes: input.notes,
  });
  if (error) throw new Error(error.message);

  if (input.invoice_id && input.status === "paid") {
    const { data: inv } = await supabase
      .from("platform_invoices")
      .select("total_amount, paid_amount")
      .eq("id", input.invoice_id)
      .maybeSingle();
    if (inv) {
      const nextPaid = Math.min(
        Number(inv.total_amount),
        Number(inv.paid_amount) + input.amount
      );
      const nextDue = Math.max(0, Number(inv.total_amount) - nextPaid);
      await supabase
        .from("platform_invoices")
        .update({
          paid_amount: nextPaid,
          due_amount: nextDue,
          status: nextDue <= 0 ? "paid" : "pending",
          paid_at: nextDue <= 0 ? new Date().toISOString() : null,
        })
        .eq("id", input.invoice_id);
    }
  }
}

export async function updatePaymentStatus(
  paymentId: string,
  status: PlatformPaymentStatus,
  refundReason = ""
): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const pay = state.payments.find((p) => p.id === paymentId);
    if (!pay) return;
    pay.status = status;
    if (status === "paid") {
      pay.verified_by = SUPER_ADMIN_EMAIL;
      pay.verified_at = new Date().toISOString();
    }
    if (status === "refunded") {
      pay.refund_reason = refundReason;
      pay.refunded_at = new Date().toISOString();
    }
    if (pay.invoice_id) {
      const inv = state.invoices.find((i) => i.id === pay.invoice_id);
      if (inv) {
        if (status === "paid") {
          inv.paid_amount = inv.total_amount;
          inv.due_amount = 0;
          inv.status = "paid";
          inv.paid_at = new Date().toISOString();
        } else if (status === "refunded") {
          inv.status = "refunded";
          inv.due_amount = 0;
        } else if (status === "failed") {
          inv.status = "failed";
        }
      }
    }
    writePreviewState(state);
    return;
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: updated, error } = await supabase
    .from("platform_payments")
    .update({
      status,
      ...(status === "paid"
        ? { verified_by: user?.id ?? null, verified_at: new Date().toISOString() }
        : {}),
      ...(status === "refunded"
        ? { refund_reason: refundReason, refunded_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", paymentId)
    .select("invoice_id, amount")
    .single();
  if (error) throw new Error(error.message);

  if (updated?.invoice_id) {
    if (status === "paid") {
      await supabase
        .from("platform_invoices")
        .update({
          paid_amount: Number(updated.amount),
          due_amount: 0,
          status: "paid",
          paid_at: new Date().toISOString(),
        })
        .eq("id", updated.invoice_id);
    } else if (status === "refunded") {
      await supabase
        .from("platform_invoices")
        .update({ status: "refunded", due_amount: 0 })
        .eq("id", updated.invoice_id);
    } else if (status === "failed") {
      await supabase
        .from("platform_invoices")
        .update({ status: "failed" })
        .eq("id", updated.invoice_id);
    }
  }
}

// ============================================================================
// TENANT POS OVERVIEW (Audited Read-Only Inspection)
// ============================================================================
export async function fetchTenantPosOverview(
  tenantId: string,
  fromDate = "",
  toDate = ""
): Promise<TenantPosOverview> {
  if (getDataMode() === "preview") {
    const all = await loadAllData();
    const inRange = (d: string) =>
      (!fromDate || d.slice(0, 10) >= fromDate) &&
      (!toDate || d.slice(0, 10) <= toDate);

    const sales = all.sales.filter((s) => inRange(s.sale_date));
    const expenses = all.expenses.filter((e) => inRange(e.expense_date));
    const orders = all.orders.filter((o) => inRange(o.order_date));
    const totalSales = sales.reduce((a, s) => a + s.total_amount, 0);
    const totalCost = sales.reduce((a, s) => a + s.cost_total, 0);
    const grossProfit = sales.reduce((a, s) => a + s.profit_total, 0);
    const totalPurchases = expenses
      .filter((e) => e.category === "purchase")
      .reduce((a, e) => a + e.amount, 0);
    const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
    const customers = new Set<string>();
    for (const s of sales) customers.add((s.customer_phone || s.customer_name).toLowerCase());
    for (const o of orders) customers.add((o.customer_phone || o.customer_name).toLowerCase());

    return {
      total_sales: totalSales,
      total_cost: totalCost,
      gross_profit: grossProfit,
      net_profit: grossProfit - (totalExpenses - totalPurchases),
      total_purchases: totalPurchases,
      total_expenses: totalExpenses,
      products_count: all.products.length,
      low_stock_count: all.products.filter((p) => p.stock_qty <= p.low_stock_threshold)
        .length,
      stock_value: all.products.reduce((a, p) => a + p.stock_qty * p.cost_price, 0),
      customers_count: customers.size,
      suppliers_count: 0,
      orders_count: orders.length,
      invoices: sales.slice(0, 50),
      products: all.products.slice(0, 50),
      expenses: expenses.slice(0, 50),
    };
  }

  const supabase = createClient();
  const { data, error } = await supabase.rpc("saas_get_tenant_pos_overview", {
    p_tenant_id: tenantId,
    p_from: fromDate || null,
    p_to: toDate || null,
  });
  if (error) throw new Error(error.message);
  return data as TenantPosOverview;
}

// ============================================================================
// ADMIN TEAM & RBAC
// ============================================================================
export async function fetchAdminUsersTeam(): Promise<AdminRoleRecord[]> {
  if (getDataMode() === "preview") {
    return readPreviewState().admins;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from("admin_users")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((a) => ({
    ...a,
    permissions: Array.isArray(a.permissions)
      ? (a.permissions as AdminPermission[])
      : [],
  })) as AdminRoleRecord[];
}

export async function saveAdminMember(input: {
  id?: string;
  email: string;
  display_name: string;
  role: AdminRole;
  permissions: AdminPermission[];
  is_active: boolean;
}): Promise<void> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    const cleanEmail = input.email.trim().toLowerCase();
    const existing = state.admins.find(
      (a) => a.id === input.id || a.email === cleanEmail
    );
    if (existing) {
      existing.display_name = input.display_name;
      existing.role =
        existing.email === SUPER_ADMIN_EMAIL ? "super_admin" : input.role;
      existing.permissions = input.permissions;
      existing.is_active =
        existing.email === SUPER_ADMIN_EMAIL ? true : input.is_active;
    } else {
      state.admins.push({
        id: makeId("adm"),
        user_id: null,
        email: cleanEmail,
        display_name: input.display_name,
        role: input.role,
        permissions: input.permissions,
        is_active: input.is_active,
        created_at: new Date().toISOString(),
      });
    }
    writePreviewState(state);
    return;
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("admin_users").upsert({
    ...(input.id ? { id: input.id } : {}),
    email: input.email.trim().toLowerCase(),
    display_name: input.display_name.trim(),
    role: input.role,
    permissions: input.permissions,
    is_active: input.is_active,
    created_by: user?.id ?? null,
  }, { onConflict: "email" });
  if (error) throw new Error(error.message);
}

export async function removeAdminMember(id: string, email: string): Promise<void> {
  if (email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
    throw new Error("Cannot remove the Primary Super Admin.");
  }
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    state.admins = state.admins.filter((a) => a.id !== id);
    writePreviewState(state);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase.from("admin_users").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// PLATFORM SETTINGS
// ============================================================================
export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  if (getDataMode() === "preview") {
    return readPreviewState().settings;
  }
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("platform_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return DEFAULT_PLATFORM_SETTINGS;
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...data,
    } as PlatformSettings;
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export async function savePlatformSettings(
  next: PlatformSettings
): Promise<PlatformSettings> {
  if (getDataMode() === "preview") {
    const state = readPreviewState();
    state.settings = { ...next, updated_at: new Date().toISOString() };
    writePreviewState(state);
    return state.settings;
  }
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("platform_settings")
    .upsert({
      id: 1,
      platform_name: next.platform_name,
      platform_tagline: next.platform_tagline,
      platform_logo_url: next.platform_logo_url,
      default_currency: next.default_currency,
      support_email: next.support_email,
      support_phone: next.support_phone,
      payment_methods: next.payment_methods,
      notification_templates: next.notification_templates,
      email_settings: next.email_settings,
      allow_new_signups: next.allow_new_signups,
      maintenance_mode: next.maintenance_mode,
      maintenance_message: next.maintenance_message,
      updated_by: user?.id ?? null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as PlatformSettings;
}

// ============================================================================
// SERVER-SIDE AUTH ADMIN ACTIONS (/api/admin/auth-action)
// ============================================================================
export async function executeOwnerAuthAction(
  payload:
    | { action: "change_email"; userId: string; newEmail: string }
    | { action: "send_password_reset"; userId: string; email: string }
    | { action: "force_logout_all"; userId: string }
    | { action: "suspend_owner"; userId: string; reason?: string }
    | { action: "reactivate_owner"; userId: string }
    | { action: "delete_auth_user"; userId: string }
): Promise<string> {
  if (getDataMode() === "preview") {
    if (payload.action === "suspend_owner") {
      await updateBusinessStatus(payload.userId, "suspended", payload.reason ?? "");
    } else if (payload.action === "reactivate_owner") {
      await updateBusinessStatus(payload.userId, "active", "");
    } else if (payload.action === "change_email") {
      const state = readPreviewState();
      state.businesses = state.businesses.map((b) =>
        b.id === payload.userId ? { ...b, email: payload.newEmail } : b
      );
      writePreviewState(state);
    } else if (payload.action === "delete_auth_user") {
      await deleteBusinessTenant(payload.userId);
    }
    return `Preview simulation: ${payload.action} completed.`;
  }

  const res = await fetch("/api/admin/auth-action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as {
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error ?? "Auth Admin action failed.");
  }
  return body.message ?? "Action completed.";
}
