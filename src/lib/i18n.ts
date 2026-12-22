import type { ExpenseCategory, Language, OrderStatus, PaymentMethod, PaymentStatus } from "./types";

export const NAV_LABELS: Record<
  "dashboard" | "products" | "sales" | "expenses" | "orders" | "reports",
  { en: string; bn: string; shortBn: string }
> = {
  dashboard: { en: "Dashboard", bn: "ড্যাশবোর্ড", shortBn: "হোম" },
  products: { en: "Products", bn: "পণ্য", shortBn: "পণ্য" },
  sales: { en: "Sales", bn: "বিক্রয়", shortBn: "বিক্রয়" },
  expenses: { en: "Expenses", bn: "খরচ", shortBn: "খরচ" },
  orders: { en: "Orders", bn: "অর্ডার", shortBn: "অর্ডার" },
  reports: { en: "Reports", bn: "রিপোর্ট", shortBn: "রিপোর্ট" },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { en: string; bn: string }> = {
  cash: { en: "Cash", bn: "নগদ" },
  bkash: { en: "bKash", bn: "বিকাশ" },
  nagad: { en: "Nagad", bn: "নগদ (Nagad)" },
  rocket: { en: "Rocket", bn: "রকেট" },
  bank: { en: "Bank", bn: "ব্যাংক" },
  card: { en: "Card", bn: "কার্ড" },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { en: string; bn: string }> = {
  paid: { en: "Paid", bn: "পরিশোধিত" },
  partial: { en: "Partial", bn: "আংশিক" },
  unpaid: { en: "Due", bn: "বাকি" },
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, { en: string; bn: string }> = {
  rent: { en: "Rent", bn: "ভাড়া" },
  salary: { en: "Salary", bn: "বেতন" },
  utilities: { en: "Utilities", bn: "বিল ও বিদ্যুৎ" },
  purchase: { en: "Stock Purchase", bn: "পণ্য ক্রয়" },
  transport: { en: "Transport", bn: "পরিবহন" },
  marketing: { en: "Marketing", bn: "মার্কেটিং" },
  packaging: { en: "Packaging", bn: "প্যাকেজিং" },
  other: { en: "Other", bn: "অন্যান্য" },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { en: string; bn: string }> = {
  pending: { en: "Pending", bn: "পেন্ডিং" },
  confirmed: { en: "Confirmed", bn: "নিশ্চিত" },
  processing: { en: "Processing", bn: "প্রক্রিয়াধীন" },
  shipped: { en: "Shipped", bn: "পাঠানো হয়েছে" },
  delivered: { en: "Delivered", bn: "ডেলিভারি" },
  cancelled: { en: "Cancelled", bn: "বাতিল" },
};

export function t(lang: Language, en: string, bn: string): string {
  return lang === "bn" ? bn : en;
}
