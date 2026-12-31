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
