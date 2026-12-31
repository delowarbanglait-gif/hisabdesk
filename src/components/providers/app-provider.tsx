"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import type {
  AppDataMode,
  AppThemeSettings,
  BusinessProfile,
  Expense,
  ExpenseInput,
  Language,
  Order,
  OrderInput,
  OrderStatus,
  Product,
  ProductInput,
  Sale,
  SaleInput,
} from "@/lib/types";
import {
  adjustProductStock,
  createExpense,
  createOrder,
  createProduct,
  createSale,
  deleteExpense,
  deleteOrder,
  deleteProduct,
  deleteSale,
  getDataMode,
  loadAllData,
  resetPreviewData,
  updateBusinessProfile,
  updateExpense,
  updateOrder,
  updateOrderStatus,
  updateProduct,
  updateSalePayment,
} from "@/lib/data/store";
import { fetchAppSettings } from "@/lib/data/admin-store";
import { applyThemeToDocument, DEFAULT_APP_SETTINGS } from "@/lib/theme";
import { createClient } from "@/lib/supabase/client";
import { isSuperAdminUser, isSupabaseConfigured } from "@/lib/supabase/config";

interface ToastItem {
  id: number;
  type: "success" | "error";
  message: string;
}

interface AppContextValue {
  mode: AppDataMode;
  isSuperAdmin: boolean;
  appSettings: AppThemeSettings;
  setAppSettings: (settings: AppThemeSettings) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  loading: boolean;
  error: string | null;
  profile: BusinessProfile;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  orders: Order[];
  refresh: () => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
  saveProfile: (
    updates: Partial<
      Pick<
        BusinessProfile,
        | "business_name"
        | "owner_name"
        | "phone"
        | "address"
        | "email"
        | "logo_url"
        | "footer_note"
        | "default_paper_size"
      >
    >
  ) => Promise<void>;
  addProduct: (input: ProductInput) => Promise<Product>;
  editProduct: (id: string, input: ProductInput) => Promise<Product>;
  adjustStock: (id: string, delta: number) => Promise<void>;
  removeProduct: (id: string) => Promise<void>;
  addSale: (input: SaleInput) => Promise<Sale>;
  editSalePayment: (id: string, updates: { paid_amount: number; payment_method: Sale["payment_method"]; notes: string; total_amount: number }) => Promise<void>;
  removeSale: (id: string) => Promise<void>;
  addExpense: (input: ExpenseInput) => Promise<Expense>;
  editExpense: (id: string, input: ExpenseInput) => Promise<Expense>;
  removeExpense: (id: string) => Promise<void>;
  addOrder: (input: OrderInput) => Promise<Order>;
  editOrder: (id: string, input: OrderInput) => Promise<void>;
  changeOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  convertOrderToSale: (order: Order) => Promise<Sale>;
  removeOrder: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetDemo: () => Promise<void>;
}

const DEFAULT_PROFILE: BusinessProfile = {
  id: "",
  business_name: "HisabDesk Store",
  owner_name: "",
  phone: "",
  address: "",
  currency: "BDT",
  language: "en",
  email: "",
  auth_email: "",
  logo_url: "",
  footer_note: "",
  default_paper_size: "a6",
};

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = "hisabdesk_lang_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const mode = getDataMode();
  const [lang, setLangState] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<BusinessProfile>(DEFAULT_PROFILE);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [appSettings, setAppSettingsState] = useState<AppThemeSettings>(DEFAULT_APP_SETTINGS);
  const [authEmail, setAuthEmail] = useState<string>("");
  const [authRole, setAuthRole] = useState<string | null>(null);

  const isSuperAdmin = isSuperAdminUser(
    authEmail || profile.auth_email || (mode === "preview" ? profile.email : ""),
    authRole
  );

  const setAppSettings = useCallback((settings: AppThemeSettings) => {
    setAppSettingsState(settings);
    applyThemeToDocument(settings);
  }, []);

  const notify = useCallback((type: "success" | "error", message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
        document.documentElement.lang = next;
      }
      if (mode === "supabase" && profile.id) {
        updateBusinessProfile({ language: next }).catch(() => {
          // Non-blocking preference save
        });
      }
    },
    [mode, profile.id]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "bn" : "en");
  }, [lang, setLang]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setAuthEmail(user?.email ?? "");
        setAuthRole(
          typeof user?.app_metadata?.role === "string"
            ? user.app_metadata.role
            : null
        );
      }
      const data = await loadAllData();
      setProfile(data.profile);
      setProducts(data.products);
      setSales(data.sales);
      setExpenses(data.expenses);
      setOrders(data.orders);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load data";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? (window.localStorage.getItem(LANG_STORAGE_KEY) as Language | null)
        : null;
    if (saved === "en" || saved === "bn") {
      document.documentElement.lang = saved;
      queueMicrotask(() => setLangState(saved));
    }

    // Load global Super Admin theme/font settings (works for login & authenticated routes)
    void fetchAppSettings().then((settings) => {
      setAppSettingsState(settings);
      applyThemeToDocument(settings);
    });

    // Only auto-load data on mount if preview mode or if user is on an authenticated app route
    const isLoginPath =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/auth") ||
        window.location.pathname.startsWith("/privacy") ||
        window.location.pathname.startsWith("/forgot-password") ||
        window.location.pathname.startsWith("/reset-password"));

    if (!isLoginPath) {
      queueMicrotask(() => {
        void refresh();
      });
    } else {
      queueMicrotask(() => setLoading(false));
    }

    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      setAuthEmail(user?.email ?? "");
      setAuthRole(
        typeof user?.app_metadata?.role === "string"
          ? user.app_metadata.role
          : null
      );

      if (event === "SIGNED_IN") {
        setLoading(true);
        window.setTimeout(() => {
          void refresh();
        }, 0);
      } else if (event === "SIGNED_OUT") {
        setProfile(DEFAULT_PROFILE);
        setProducts([]);
        setSales([]);
        setExpenses([]);
        setOrders([]);
        setError(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refresh]);

  const saveProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          BusinessProfile,
          | "business_name"
          | "owner_name"
          | "phone"
          | "address"
          | "email"
          | "logo_url"
          | "footer_note"
          | "default_paper_size"
        >
      >
    ) => {
      const updated = await updateBusinessProfile(updates);
      setProfile(updated);
      notify("success", lang === "bn" ? "দোকানের তথ্য আপডেট হয়েছে" : "Shop settings updated");
    },
    [lang, notify]
  );

  const addProduct = useCallback(
    async (input: ProductInput) => {
      const created = await createProduct(input);
      setProducts((prev) => [created, ...prev]);
      notify("success", lang === "bn" ? "পণ্য যোগ করা হয়েছে" : "Product added");
      return created;
    },
    [lang, notify]
  );

  const editProduct = useCallback(
    async (id: string, input: ProductInput) => {
      const updated = await updateProduct(id, input);
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      notify("success", lang === "bn" ? "পণ্য আপডেট হয়েছে" : "Product updated");
      return updated;
    },
    [lang, notify]
  );

  const adjustStock = useCallback(
    async (id: string, delta: number) => {
      const newQty = await adjustProductStock(id, delta);
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, stock_qty: newQty } : p))
      );
    },
    []
  );

  const removeProduct = useCallback(
    async (id: string) => {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      notify("success", lang === "bn" ? "পণ্য মুছে ফেলা হয়েছে" : "Product deleted");
    },
    [lang, notify]
  );

  const addSale = useCallback(
    async (input: SaleInput) => {
      const created = await createSale(
        input,
        sales.map((s) => s.invoice_no)
      );
      await refresh();
      notify(
        "success",
        lang === "bn"
          ? `ইনভয়েস ${created.invoice_no} তৈরি হয়েছে`
          : `Invoice ${created.invoice_no} created`
      );
      return created;
    },
    [lang, notify, refresh, sales]
  );

  const editSalePayment = useCallback(
    async (
      id: string,
      updates: {
        paid_amount: number;
        payment_method: Sale["payment_method"];
        notes: string;
        total_amount: number;
      }
    ) => {
      await updateSalePayment(id, updates);
      await refresh();
      notify("success", lang === "bn" ? "পেমেন্ট আপডেট হয়েছে" : "Payment updated");
    },
    [lang, notify, refresh]
  );

  const removeSale = useCallback(
    async (id: string) => {
      await deleteSale(id);
      await refresh();
      notify(
        "success",
        lang === "bn" ? "বিক্রয় মুছে স্টক ফিরিয়ে আনা হয়েছে" : "Sale deleted & stock restored"
      );
    },
    [lang, notify, refresh]
  );

  const addExpense = useCallback(
    async (input: ExpenseInput) => {
      const created = await createExpense(input);
      setExpenses((prev) => [created, ...prev]);
      notify("success", lang === "bn" ? "খরচ যোগ করা হয়েছে" : "Expense recorded");
      return created;
    },
    [lang, notify]
  );

  const editExpense = useCallback(
    async (id: string, input: ExpenseInput) => {
      const updated = await updateExpense(id, input);
      setExpenses((prev) => prev.map((e) => (e.id === id ? updated : e)));
      notify("success", lang === "bn" ? "খরচ আপডেট হয়েছে" : "Expense updated");
      return updated;
    },
    [lang, notify]
  );

  const removeExpense = useCallback(
    async (id: string) => {
      await deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      notify("success", lang === "bn" ? "খরচ মুছে ফেলা হয়েছে" : "Expense deleted");
    },
    [lang, notify]
  );

  const addOrder = useCallback(
    async (input: OrderInput) => {
      const created = await createOrder(
        input,
        orders.map((o) => o.order_no)
      );
      setOrders((prev) => [created, ...prev]);
      notify(
        "success",
        lang === "bn"
          ? `অর্ডার ${created.order_no} তৈরি হয়েছে`
          : `Order ${created.order_no} created`
      );
      return created;
    },
    [lang, notify, orders]
  );

  const editOrder = useCallback(
    async (id: string, input: OrderInput) => {
      await updateOrder(id, input);
      await refresh();
      notify("success", lang === "bn" ? "অর্ডার আপডেট হয়েছে" : "Order updated");
    },
    [lang, notify, refresh]
  );

  const changeOrderStatus = useCallback(
    async (id: string, status: OrderStatus) => {
      await updateOrderStatus(id, status);
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status } : o))
      );
      notify("success", lang === "bn" ? "স্ট্যাটাস আপডেট হয়েছে" : "Order status updated");
    },
    [lang, notify]
  );

  const convertOrderToSale = useCallback(
    async (order: Order) => {
      const sale = await createSale(
        {
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          discount: order.discount,
          delivery_charge: order.delivery_charge,
          paid_amount: order.total_amount,
          payment_method: order.payment_method,
          notes: `${order.order_no}${order.notes ? ` · ${order.notes}` : ""}`,
          sale_date: order.order_date,
          items: order.items.map((it) => ({
            product_id: it.product_id,
            product_name: it.product_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
            cost_price: it.cost_price,
          })),
        },
        sales.map((s) => s.invoice_no)
      );
      await updateOrderStatus(order.id, "delivered", sale.id);
      await refresh();
      notify(
        "success",
        lang === "bn"
          ? `অর্ডারটি ইনভয়েস ${sale.invoice_no}-এ রূপান্তরিত হয়েছে`
          : `Converted to invoice ${sale.invoice_no}`
      );
      return sale;
    },
    [lang, notify, refresh, sales]
  );

  const removeOrder = useCallback(
    async (id: string) => {
      await deleteOrder(id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
      notify("success", lang === "bn" ? "অর্ডার মুছে ফেলা হয়েছে" : "Order deleted");
    },
    [lang, notify]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    setAuthEmail("");
    setAuthRole(null);
    setProfile(DEFAULT_PROFILE);
    setProducts([]);
    setSales([]);
    setExpenses([]);
    setOrders([]);
    router.replace("/login");
    router.refresh();
  }, [router]);

  const resetDemo = useCallback(async () => {
    resetPreviewData();
    await refresh();
    notify("success", lang === "bn" ? "ডেমো ডেটা রিসেট হয়েছে" : "Preview data reset");
  }, [lang, notify, refresh]);

  return (
    <AppContext.Provider
      value={{
        mode,
        isSuperAdmin,
        appSettings,
        setAppSettings,
        lang,
        setLang,
        toggleLang,
        loading,
        error,
        profile,
        products,
        sales,
        expenses,
        orders,
        refresh,
        notify,
        saveProfile,
        addProduct,
        editProduct,
        adjustStock,
        removeProduct,
        addSale,
        editSalePayment,
        removeSale,
        addExpense,
        editExpense,
        removeExpense,
        addOrder,
        editOrder,
        changeOrderStatus,
        convertOrderToSale,
        removeOrder,
        signOut,
        resetDemo,
      }}
    >
      {children}

      {/* Global Toast Stack */}
      <div
        className="fixed top-4 right-4 z-[80] flex flex-col gap-2 max-w-[92vw] sm:max-w-sm pointer-events-none no-print"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              toast.type === "success"
                ? "bg-white border-[#b7dfd0] text-[#0c5540]"
                : "bg-white border-[#f5c2bd] text-[#b42318]"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0f6a4f]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#b42318]" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== toast.id))
              }
              className="text-[#76827a] hover:text-[#17201c] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
