export type Language = "en" | "bn";

export type PaymentMethod =
  | "cash"
  | "bkash"
  | "nagad"
  | "rocket"
  | "bank"
  | "card";

export type PaymentStatus = "paid" | "partial" | "unpaid";

export type ExpenseCategory =
  | "rent"
  | "salary"
  | "utilities"
  | "purchase"
  | "transport"
  | "marketing"
  | "packaging"
  | "other";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface BusinessProfile {
  id: string;
  business_name: string;
  owner_name: string;
  phone: string;
  address: string;
  currency: string;
  language: Language;
  email?: string;
  auth_email?: string;
  logo_url?: string;
  footer_note?: string;
  default_paper_size?: PaperSize;
}

export type PaperSize = "a6" | "a4" | "80mm";

export interface CustomFontEntry {
  name: string;
  url: string;
  uploaded_at: string;
}

export interface AppThemeSettings {
  theme_color: string;
  font_family: string;
  font_url: string;
  available_fonts: CustomFontEntry[];
  updated_at?: string;
}

export type ActivityAction = "login" | "create" | "update" | "delete";

export interface ActivityLog {
  id: string;
  user_id: string | null;
  actor_email: string;
  action: ActivityAction;
  table_name: string;
  record_id: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  signup_date: string;
  last_login: string | null;
  business_name: string;
  owner_name: string;
  phone: string;
  address: string;
}

export interface AdminUserRecords {
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  orders: Order[];
}

export interface Product {
  id: string;
  user_id?: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost_price: number;
  selling_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
  line_total: number;
  line_profit: number;
}

export interface Sale {
  id: string;
  user_id?: string;
  invoice_no: string;
  customer_name: string;
  customer_phone: string;
  subtotal: number;
  discount: number;
  delivery_charge: number;
  total_amount: number;
  cost_total: number;
  profit_total: number;
  paid_amount: number;
  due_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes: string;
  sale_date: string;
  created_at: string;
  updated_at: string;
  items: SaleItem[];
}

export interface Expense {
  id: string;
  user_id?: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  payment_method: PaymentMethod;
  expense_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
  line_total: number;
}

export interface Order {
  id: string;
  user_id?: string;
  order_no: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  subtotal: number;
  discount: number;
  delivery_charge: number;
  total_amount: number;
  advance_paid: number;
  due_amount: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  notes: string;
  converted_sale_id: string | null;
  order_date: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost_price: number;
  selling_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  description: string;
}

export interface LineItemInput {
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
}

export interface SaleInput {
  customer_name: string;
  customer_phone: string;
  discount: number;
  delivery_charge: number;
  paid_amount: number;
  payment_method: PaymentMethod;
  notes: string;
  sale_date: string;
  items: LineItemInput[];
}

export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  payment_method: PaymentMethod;
  expense_date: string;
  notes: string;
}

export interface OrderInput {
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  discount: number;
  delivery_charge: number;
  advance_paid: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  notes: string;
  order_date: string;
  items: LineItemInput[];
}

export type AppDataMode = "supabase" | "preview";

// ============================================================================
// SAAS SUPER ADMIN CONTROL PANEL TYPES
// ============================================================================

export type TenantAccountStatus = "active" | "suspended" | "blocked";

export type AdminPermission =
  | "overview"
  | "businesses"
  | "owners"
  | "subscriptions"
  | "plans"
  | "payments"
  | "invoices"
  | "revenue"
  | "pos_overview"
  | "admin_users"
  | "logs"
  | "settings";

export type AdminRole =
  | "super_admin"
  | "admin"
  | "billing_admin"
  | "support_admin";

export interface AdminRoleRecord {
  id: string;
  user_id: string | null;
  email: string;
  display_name: string;
  role: AdminRole;
  permissions: AdminPermission[];
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export type BillingCycle = "monthly" | "yearly" | "custom";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled"
  | "expired";

export interface PlanLimits {
  max_products: number; // -1 = unlimited
  max_monthly_sales: number;
  max_users: number;
  whatsapp_invoice: boolean;
  reports_export: boolean;
  custom_branding: boolean;
  priority_support: boolean;
}

export interface SubscriptionPlan {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  price_custom: number | null;
  currency: string;
  trial_days: number;
  is_active: boolean;
  sort_order: number;
  limits: PlanLimits;
  features: string[];
  created_at?: string;
  updated_at?: string;
}

export interface SaasSubscription {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_email?: string;
  plan_id: string | null;
  plan_name: string;
  plan_slug: string;
  billing_cycle: BillingCycle;
  status: SubscriptionStatus;
  price_amount: number;
  currency: string;
  trial_ends_at: string | null;
  current_period_start: string;
  current_period_end: string;
  auto_renew: boolean;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  renewal_notice_sent_at: string | null;
  notes: string;
  created_at?: string;
}

export type PlatformInvoiceStatus =
  | "paid"
  | "unpaid"
  | "pending"
  | "failed"
  | "refunded"
  | "void";

export interface PlatformInvoice {
  id: string;
  invoice_no: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_email?: string;
  subscription_id: string | null;
  plan_name: string;
  billing_period_start: string | null;
  billing_period_end: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  currency: string;
  status: PlatformInvoiceStatus;
  due_date: string;
  issued_at: string;
  paid_at: string | null;
  notes: string;
}

export type PlatformPaymentMethod =
  | "cash"
  | "bkash"
  | "nagad"
  | "rocket"
  | "bank"
  | "card"
  | "manual";

export type PlatformPaymentStatus = "paid" | "pending" | "failed" | "refunded";

export interface PlatformPayment {
  id: string;
  invoice_id: string | null;
  invoice_no?: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_email?: string;
  amount: number;
  currency: string;
  method: PlatformPaymentMethod;
  reference_no: string;
  status: PlatformPaymentStatus;
  verified_by: string | null;
  verified_at: string | null;
  refund_reason: string;
  refunded_at: string | null;
  notes: string;
  paid_at: string;
}

export interface SaasBusinessSummary {
  id: string;
  email: string;
  signup_date: string;
  last_login: string | null;
  business_name: string;
  owner_name: string;
  phone: string;
  address: string;
  account_status: TenantAccountStatus;
  status_reason: string;
  suspended_at: string | null;
  blocked_at: string | null;
  products_count: number;
  sales_count: number;
  expenses_count: number;
  orders_count: number;
  total_pos_sales: number;
  subscription: {
    id: string;
    plan_id: string | null;
    plan_name: string;
    plan_slug: string;
    billing_cycle: BillingCycle;
    status: SubscriptionStatus;
    price_amount: number;
    current_period_end: string;
    trial_ends_at: string | null;
  } | null;
}

export interface TenantPosOverview {
  total_sales: number;
  total_cost: number;
  gross_profit: number;
  net_profit: number;
  total_purchases: number;
  total_expenses: number;
  products_count: number;
  low_stock_count: number;
  stock_value: number;
  customers_count: number;
  suppliers_count: number;
  orders_count: number;
  invoices: Array<{
    id: string;
    invoice_no: string;
    customer_name: string;
    customer_phone: string;
    total_amount: number;
    paid_amount: number;
    due_amount: number;
    profit_total: number;
    payment_status: string;
    payment_method: string;
    sale_date: string;
  }>;
  products: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    cost_price: number;
    selling_price: number;
    stock_qty: number;
    low_stock_threshold: number;
  }>;
  expenses: Array<{
    id: string;
    title: string;
    category: string;
    amount: number;
    payment_method: string;
    expense_date: string;
  }>;
}

export interface PlatformPaymentMethodConfig {
  code: PlatformPaymentMethod;
  label: string;
  enabled: boolean;
  instructions: string;
}

export interface PlatformSettings {
  platform_name: string;
  platform_tagline: string;
  platform_logo_url: string;
  default_currency: string;
  support_email: string;
  support_phone: string;
  payment_methods: PlatformPaymentMethodConfig[];
  notification_templates: {
    renewal_reminder: string;
    expiry_notice: string;
    payment_receipt: string;
  };
  email_settings: {
    sender_name: string;
    sender_email: string;
    smtp_host: string;
    smtp_port: number;
    enabled: boolean;
  };
  allow_new_signups: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  updated_at?: string;
}

