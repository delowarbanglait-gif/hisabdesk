import { z } from "zod";

export const paymentMethodSchema = z.enum([
  "cash",
  "bkash",
  "nagad",
  "rocket",
  "bank",
  "card",
]);

export const expenseCategorySchema = z.enum([
  "rent",
  "salary",
  "utilities",
  "purchase",
  "transport",
  "marketing",
  "packaging",
  "other",
]);

export const orderStatusSchema = z.enum([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  sku: z.string().trim().max(40).default(""),
  category: z.string().trim().min(1, "Category is required").max(60),
  unit: z.string().trim().min(1, "Unit is required").max(20),
  cost_price: z.number().finite().min(0, "Cost price cannot be negative"),
  selling_price: z.number().finite().min(0, "Selling price cannot be negative"),
  stock_qty: z.number().finite().min(0, "Stock cannot be negative"),
  low_stock_threshold: z.number().finite().min(0, "Threshold cannot be negative"),
  description: z.string().trim().max(300).default(""),
});

export const lineItemSchema = z.object({
  product_id: z.string().nullable(),
  product_name: z.string().trim().min(1, "Item name is required"),
  quantity: z.number().finite().positive("Quantity must be greater than 0"),
  unit_price: z.number().finite().min(0, "Unit price cannot be negative"),
  cost_price: z.number().finite().min(0, "Cost price cannot be negative"),
});

export const saleSchema = z.object({
  customer_name: z.string().trim().max(100).default("Walk-in Customer"),
  customer_phone: z.string().trim().max(24).default(""),
  discount: z.number().finite().min(0, "Discount cannot be negative"),
  delivery_charge: z.number().finite().min(0, "Delivery charge cannot be negative"),
  paid_amount: z.number().finite().min(0, "Paid amount cannot be negative"),
  payment_method: paymentMethodSchema,
  notes: z.string().trim().max(300).default(""),
  sale_date: z.string().min(1, "Date is required"),
  items: z.array(lineItemSchema).min(1, "Add at least one item to the invoice"),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, "Expense title is required").max(120),
  category: expenseCategorySchema,
  amount: z.number().finite().positive("Amount must be greater than 0"),
  payment_method: paymentMethodSchema,
  expense_date: z.string().min(1, "Date is required"),
  notes: z.string().trim().max(300).default(""),
});

export const orderSchema = z.object({
  customer_name: z.string().trim().min(1, "Customer name is required").max(100),
  customer_phone: z.string().trim().max(24).default(""),
  delivery_address: z.string().trim().max(240).default(""),
  discount: z.number().finite().min(0, "Discount cannot be negative"),
  delivery_charge: z.number().finite().min(0, "Delivery charge cannot be negative"),
  advance_paid: z.number().finite().min(0, "Advance cannot be negative"),
  status: orderStatusSchema,
  payment_method: paymentMethodSchema,
  notes: z.string().trim().max(300).default(""),
  order_date: z.string().min(1, "Date is required"),
  items: z.array(lineItemSchema).min(1, "Add at least one item to the order"),
});

export const paperSizeSchema = z.enum(["a6", "a4", "80mm"]);

export const safeLogoUrlSchema = z
  .string()
  .trim()
  .max(400000, "Logo image is too large")
  .refine(
    (val) =>
      val === "" ||
      /^https?:\/\/.+/i.test(val) ||
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
    "Logo must be a PNG, JPG, or WebP image URL"
  )
  .default("");

export const profileSchema = z.object({
  business_name: z.string().trim().min(1, "Business name is required").max(100),
  owner_name: z.string().trim().max(80).default(""),
  phone: z.string().trim().max(24).default(""),
  address: z.string().trim().max(200).default(""),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address")
    .default(""),
  logo_url: safeLogoUrlSchema,
  footer_note: z.string().trim().max(240).default(""),
  default_paper_size: paperSizeSchema.default("a6"),
});

export function getFirstZodError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Invalid input. Please check the form.";
}
