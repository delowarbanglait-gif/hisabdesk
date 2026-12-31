"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Package,
  Pencil,
  Trash2,
  Minus,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber, formatTaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import { getFirstZodError, productSchema } from "@/lib/validation";
import type { Product, ProductInput } from "@/lib/types";

const UNIT_OPTIONS = ["pcs", "kg", "g", "liter", "bottle", "bag", "box", "pack", "dozen", "set"];

const EMPTY_FORM: ProductInput = {
  name: "",
  sku: "",
  category: "General",
  unit: "pcs",
  cost_price: 0,
  selling_price: 0,
  stock_qty: 0,
  low_stock_threshold: 5,
  description: "",
};

export function ProductsView() {
  const { lang, products, addProduct, editProduct, adjustStock, removeProduct, notify } = useApp();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const f = params.get("filter");
    if (f === "low" || f === "out") {
      queueMicrotask(() => setStockFilter(f));
    }
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (stockFilter === "low" && p.stock_qty > p.low_stock_threshold) return false;
      if (stockFilter === "out" && p.stock_qty > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  const summary = useMemo(() => {
    const totalItems = products.reduce((sum, p) => sum + p.stock_qty, 0);
    const costValue = products.reduce((sum, p) => sum + p.stock_qty * p.cost_price, 0);
    const retailValue = products.reduce((sum, p) => sum + p.stock_qty * p.selling_price, 0);
    const lowCount = products.filter((p) => p.stock_qty <= p.low_stock_threshold).length;
    return { totalItems, costValue, retailValue, lowCount };
  }, [products]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      stock_qty: product.stock_qty,
      low_stock_threshold: product.low_stock_threshold,
      description: product.description,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse({
      ...form,
      cost_price: Number(form.cost_price),
      selling_price: Number(form.selling_price),
      stock_qty: Number(form.stock_qty),
      low_stock_threshold: Number(form.low_stock_threshold),
    });
    if (!parsed.success) {
      notify("error", getFirstZodError(parsed.error));
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await editProduct(editing.id, parsed.data);
      } else {
        await addProduct(parsed.data);
      }
      setModalOpen(false);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeProduct(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to delete product");
    } finally {
      setDeleting(false);
    }
  };

  const unitMargin = form.selling_price - form.cost_price;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
            {t(lang, "Products", "পণ্য ও স্টক")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Track inventory, purchase cost, selling price & low stock alerts.",
              "পণ্যের স্টক, ক্রয়মূল্য, বিক্রয়মূল্য এবং লো-স্টক অ্যালার্ট পরিচালনা করুন।"
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          id="btn-add-product"
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, "Add Product", "নতুন পণ্য")}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Total Products", "মোট পণ্য")}
          value={formatNumber(products.length, lang)}
          hint={`${formatNumber(summary.totalItems, lang)} ${t(lang, "units in stock", "ইউনিট স্টকে")}`}
          icon={<Package className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Stock Cost Value", "স্টকের ক্রয়মূল্য")}
          value={formatTaka(summary.costValue, lang)}
          icon={<Package className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Retail Value", "বিক্রয়মূল্যের স্টক")}
          value={formatTaka(summary.retailValue, lang)}
          tone="brand"
          icon={<Package className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Low Stock", "স্টক কম")}
          value={formatNumber(summary.lowCount, lang)}
          tone={summary.lowCount > 0 ? "warning" : "default"}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
      </div>

      {/* Filters */}
      <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, "Search name, SKU or category...", "নাম, SKU বা ক্যাটাগরি খুঁজুন...")}
            className="field-input !pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="field-input sm:w-44"
          aria-label="Filter by category"
        >
          <option value="all">{t(lang, "All Categories", "সকল ক্যাটাগরি")}</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as "all" | "low" | "out")}
          className="field-input sm:w-40"
          aria-label="Filter by stock status"
        >
          <option value="all">{t(lang, "All Stock", "সকল স্টক")}</option>
          <option value="low">{t(lang, "Low Stock", "স্টক কম")}</option>
          <option value="out">{t(lang, "Out of Stock", "স্টক শেষ")}</option>
        </select>
      </div>

      {/* Product List */}
      <div className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Package className="w-6 h-6" />}
            title={t(lang, "No products found", "কোনো পণ্য পাওয়া যায়নি")}
            description={t(
              lang,
              "Add your first product to track stock levels and auto-calculate sale profit.",
              "স্টক ও বিক্রয় লাভ হিসাব করতে আপনার প্রথম পণ্যটি যোগ করুন।"
            )}
            action={
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="w-4 h-4" />
                {t(lang, "Add Product", "নতুন পণ্য")}
              </button>
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                    <th className="px-4 py-3">{t(lang, "Product", "পণ্য")}</th>
                    <th className="px-4 py-3">{t(lang, "Category", "ক্যাটাগরি")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Cost", "ক্রয়মূল্য")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Price", "বিক্রয়মূল্য")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Profit/Unit", "লাভ/ইউনিট")}</th>
                    <th className="px-4 py-3 text-center">{t(lang, "Stock", "স্টক")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Actions", "অ্যাকশন")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {filtered.map((p) => {
                    const isOut = p.stock_qty <= 0;
                    const isLow = p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold;
                    const profit = p.selling_price - p.cost_price;
                    return (
                      <tr key={p.id} className="hover:bg-[#f9faf8] transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#17201c]">{p.name}</div>
                          <div className="text-xs text-[#76827a]">
                            {p.sku || "—"} · {p.unit}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#536058]">{p.category}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#536058]">
                          {formatTaka(p.cost_price, lang)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#17201c]">
                          {formatTaka(p.selling_price, lang)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#0c5540]">
                          {formatTaka(profit, lang)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void adjustStock(p.id, -1)}
                              className="w-6 h-6 rounded-md border border-[#e3e6de] flex items-center justify-center hover:bg-[#eff1ec] cursor-pointer"
                              aria-label="Decrease stock"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <Badge tone={isOut ? "danger" : isLow ? "warning" : "success"}>
                              {formatNumber(p.stock_qty, lang)} {p.unit}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => void adjustStock(p.id, 1)}
                              className="w-6 h-6 rounded-md border border-[#e3e6de] flex items-center justify-center hover:bg-[#eff1ec] cursor-pointer"
                              aria-label="Increase stock"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 rounded-lg text-[#536058] hover:text-[#17201c] hover:bg-[#eff1ec] cursor-pointer"
                              aria-label="Edit product"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 rounded-lg text-[#b42318] hover:bg-[#fdecea] cursor-pointer"
                              aria-label="Delete product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#eff1ec]">
              {filtered.map((p) => {
                const isOut = p.stock_qty <= 0;
                const isLow = p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold;
                return (
                  <div key={p.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#17201c]">{p.name}</div>
                        <div className="text-xs text-[#76827a]">
                          {p.category} {p.sku ? `· ${p.sku}` : ""}
                        </div>
                      </div>
                      <Badge tone={isOut ? "danger" : isLow ? "warning" : "success"}>
                        {formatNumber(p.stock_qty, lang)} {p.unit}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <div className="space-x-3 tabular-nums">
                        <span className="text-[#536058]">
                          {t(lang, "Cost", "ক্রয়")}: <strong>{formatTaka(p.cost_price, lang)}</strong>
                        </span>
                        <span className="text-[#17201c]">
                          {t(lang, "Sale", "বিক্রয়")}: <strong>{formatTaka(p.selling_price, lang)}</strong>
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void adjustStock(p.id, -1)}
                          className="btn-secondary !py-1 !px-2.5 !text-xs"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void adjustStock(p.id, 1)}
                          className="btn-secondary !py-1 !px-2.5 !text-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="btn-secondary !py-1 !px-2.5 !text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 rounded-lg border border-[#f5c2bd] text-[#b42318] bg-[#fdecea]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? t(lang, "Edit Product", "পণ্য আপডেট করুন")
            : t(lang, "Add New Product", "নতুন পণ্য যোগ করুন")
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="field-label" htmlFor="prod-name">
              {t(lang, "Product Name", "পণ্যের নাম")} *
            </label>
            <input
              id="prod-name"
              className="field-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t(lang, "e.g. Miniket Rice 5kg", "যেমন: মিনিকেট চাল ৫ কেজি")}
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label" htmlFor="prod-sku">SKU</label>
              <input
                id="prod-sku"
                className="field-input"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="SKU-001"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="prod-cat">
                {t(lang, "Category", "ক্যাটাগরি")} *
              </label>
              <input
                id="prod-cat"
                className="field-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Grocery"
                required
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="field-label" htmlFor="prod-unit">
                {t(lang, "Unit", "একক")}
              </label>
              <select
                id="prod-unit"
                className="field-input"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="prod-cost">
                {t(lang, "Cost Price (৳)", "ক্রয়মূল্য (৳)")} *
              </label>
              <input
                id="prod-cost"
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="prod-price">
                {t(lang, "Selling Price (৳)", "বিক্রয়মূল্য (৳)")} *
              </label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#e9f4ef] px-3.5 py-2 text-xs font-semibold text-[#0c5540] flex items-center justify-between">
            <span>{t(lang, "Estimated Profit per Unit", "প্রতি ইউনিটে লাভ")}</span>
            <span className="tabular-nums">{formatTaka(unitMargin, lang)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="prod-stock">
                {t(lang, "Stock Quantity", "স্টক পরিমাণ")} *
              </label>
              <input
                id="prod-stock"
                type="number"
                min="0"
                step="0.01"
                className="field-input tabular-nums"
                value={form.stock_qty}
                onChange={(e) => setForm({ ...form, stock_qty: Number(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="prod-low">
                {t(lang, "Low Stock Alert At", "লো-স্টক অ্যালার্ট")}
              </label>
              <input
                id="prod-low"
                type="number"
                min="0"
                step="1"
                className="field-input tabular-nums"
                value={form.low_stock_threshold}
                onChange={(e) =>
                  setForm({ ...form, low_stock_threshold: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="prod-desc">
              {t(lang, "Description (Optional)", "বিবরণ (ঐচ্ছিক)")}
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              className="field-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={saving} id="btn-save-product" className="btn-primary">
              {saving
                ? "..."
                : editing
                  ? t(lang, "Update Product", "আপডেট করুন")
                  : t(lang, "Save Product", "সেভ করুন")}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t(lang, "Delete Product?", "পণ্য মুছে ফেলবেন?")}
        description={t(
          lang,
          `This will permanently remove "${deleteTarget?.name ?? ""}" from inventory.`,
          `"${deleteTarget?.name ?? ""}" স্থায়ীভাবে মুছে ফেলা হবে।`
        )}
        confirmLabel={t(lang, "Delete", "মুছে ফেলুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={deleting}
      />
    </div>
  );
}
