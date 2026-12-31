"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, Wallet, Pencil, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { formatDateShort, formatNumber, formatTaka, todayISO } from "@/lib/format";
import { EXPENSE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS, t } from "@/lib/i18n";
import { expenseSchema, getFirstZodError } from "@/lib/validation";
import type { Expense, ExpenseCategory, ExpenseInput, PaymentMethod } from "@/lib/types";

const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

function makeEmpty(): ExpenseInput {
  return {
    title: "",
    category: "other",
    amount: 0,
    payment_method: "cash",
    expense_date: todayISO(),
    notes: "",
  };
}

export function ExpensesView() {
  const { lang, expenses, addExpense, editExpense, removeExpense, notify } = useApp();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseInput>(makeEmpty);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      queueMicrotask(() => setModalOpen(true));
    }
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter]);

  const summary = useMemo(() => {
    const today = todayISO();
    const todaySum = expenses
      .filter((e) => e.expense_date === today)
      .reduce((s, e) => s + e.amount, 0);
    const totalSum = expenses.reduce((s, e) => s + e.amount, 0);
    const byCat = new Map<ExpenseCategory, number>();
    for (const e of expenses) {
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
    }
    let topCat: ExpenseCategory | null = null;
    let topVal = 0;
    for (const [cat, val] of byCat.entries()) {
      if (val > topVal) {
        topCat = cat;
        topVal = val;
      }
    }
    return { todaySum, totalSum, topCat, topVal };
  }, [expenses]);

  const openCreate = () => {
    setEditing(null);
    setForm(makeEmpty());
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setForm({
      title: exp.title,
      category: exp.category,
      amount: exp.amount,
      payment_method: exp.payment_method,
      expense_date: exp.expense_date,
      notes: exp.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = expenseSchema.safeParse({
      ...form,
      amount: Number(form.amount),
    });
    if (!parsed.success) {
      notify("error", getFirstZodError(parsed.error));
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await editExpense(editing.id, parsed.data);
      } else {
        await addExpense(parsed.data);
      }
      setModalOpen(false);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeExpense(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
            {t(lang, "Daily Expenses", "দৈনিক খরচ")}
          </h1>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Record daily shop costs, bills, transport & marketing expenses.",
              "দৈনন্দিন দোকান খরচ, বিল, পরিবহন ও মার্কেটিং খরচ লিখুন।"
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          id="btn-add-expense"
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, "Add Expense", "নতুন খরচ")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label={t(lang, "Today's Expenses", "আজকের খরচ")}
          value={formatTaka(summary.todaySum, lang)}
          tone="danger"
          icon={<Wallet className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Total Expenses", "মোট খরচ")}
          value={formatTaka(summary.totalSum, lang)}
          hint={`${formatNumber(expenses.length, lang)} ${t(lang, "records", "টি এন্ট্রি")}`}
          tone="danger"
          icon={<Wallet className="w-4 h-4" />}
        />
        <StatCard
          label={t(lang, "Top Category", "সর্বোচ্চ খরচের খাত")}
          value={summary.topCat ? EXPENSE_CATEGORY_LABELS[summary.topCat][lang] : "—"}
          hint={summary.topVal > 0 ? formatTaka(summary.topVal, lang) : undefined}
          icon={<Wallet className="w-4 h-4" />}
        />
      </div>

      <div className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, "Search expenses...", "খরচ খুঁজুন...")}
            className="field-input !pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="field-input sm:w-48"
        >
          <option value="all">{t(lang, "All Categories", "সকল খাত")}</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {EXPENSE_CATEGORY_LABELS[cat][lang]}
            </option>
          ))}
        </select>
      </div>

      <div className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Wallet className="w-6 h-6" />}
            title={t(lang, "No expenses found", "কোনো খরচ পাওয়া যায়নি")}
            description={t(
              lang,
              "Track every business expense to see your true net profit in real time.",
              "সঠিক নিট লাভ জানতে প্রতিটি খরচ এখানে সংরক্ষণ করুন।"
            )}
            action={
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="w-4 h-4" />
                {t(lang, "Add Expense", "নতুন খরচ")}
              </button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e6de] bg-[#f9faf8] text-left text-xs font-semibold text-[#536058]">
                    <th className="px-4 py-3">{t(lang, "Expense", "বিবরণ")}</th>
                    <th className="px-4 py-3">{t(lang, "Category", "খাত")}</th>
                    <th className="px-4 py-3">{t(lang, "Method", "মাধ্যম")}</th>
                    <th className="px-4 py-3">{t(lang, "Date", "তারিখ")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Amount", "পরিমাণ")}</th>
                    <th className="px-4 py-3 text-right">{t(lang, "Actions", "অ্যাকশন")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff1ec]">
                  {filtered.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#f9faf8]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#17201c]">{exp.title}</div>
                        {exp.notes && (
                          <div className="text-xs text-[#76827a]">{exp.notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="neutral">
                          {EXPENSE_CATEGORY_LABELS[exp.category][lang]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-[#536058]">
                        {PAYMENT_METHOD_LABELS[exp.payment_method][lang]}
                      </td>
                      <td className="px-4 py-3 text-[#536058] tabular-nums">
                        {formatDateShort(exp.expense_date, lang)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#b42318] tabular-nums">
                        {formatTaka(exp.amount, lang)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(exp)}
                            className="p-1.5 rounded-lg text-[#536058] hover:bg-[#eff1ec] cursor-pointer"
                            aria-label="Edit expense"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exp)}
                            className="p-1.5 rounded-lg text-[#b42318] hover:bg-[#fdecea] cursor-pointer"
                            aria-label="Delete expense"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[#eff1ec]">
              {filtered.map((exp) => (
                <div key={exp.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#17201c]">{exp.title}</div>
                      <div className="text-xs text-[#76827a] mt-0.5">
                        {EXPENSE_CATEGORY_LABELS[exp.category][lang]} ·{" "}
                        {formatDateShort(exp.expense_date, lang)}
                      </div>
                    </div>
                    <div className="font-bold text-sm text-[#b42318] tabular-nums shrink-0">
                      {formatTaka(exp.amount, lang)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#536058]">
                      {PAYMENT_METHOD_LABELS[exp.payment_method][lang]}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(exp)}
                        className="btn-secondary !py-1 !px-2.5 !text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(exp)}
                        className="p-1.5 rounded-lg border border-[#f5c2bd] text-[#b42318] bg-[#fdecea]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? t(lang, "Edit Expense", "খরচ আপডেট করুন")
            : t(lang, "Add New Expense", "নতুন খরচ যোগ করুন")
        }
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="field-label" htmlFor="exp-title">
              {t(lang, "Title / Description", "খরচের বিবরণ")} *
            </label>
            <input
              id="exp-title"
              className="field-input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t(lang, "e.g. Shop rent", "যেমন: দোকান ভাড়া")}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="exp-amount">
                {t(lang, "Amount (৳)", "পরিমাণ (৳)")} *
              </label>
              <input
                id="exp-amount"
                type="number"
                min="0.01"
                step="0.01"
                className="field-input tabular-nums"
                value={form.amount || ""}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="exp-date">
                {t(lang, "Date", "তারিখ")} *
              </label>
              <input
                id="exp-date"
                type="date"
                className="field-input"
                value={form.expense_date}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="exp-cat">
                {t(lang, "Category", "খাত")}
              </label>
              <select
                id="exp-cat"
                className="field-input"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as ExpenseCategory })
                }
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat][lang]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="exp-method">
                {t(lang, "Payment Method", "পেমেন্ট মাধ্যম")}
              </label>
              <select
                id="exp-method"
                className="field-input"
                value={form.payment_method}
                onChange={(e) =>
                  setForm({ ...form, payment_method: e.target.value as PaymentMethod })
                }
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="exp-notes">
              {t(lang, "Notes (Optional)", "নোট (ঐচ্ছিক)")}
            </label>
            <textarea
              id="exp-notes"
              rows={2}
              className="field-input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={saving} id="btn-save-expense" className="btn-primary">
              {saving
                ? "..."
                : editing
                  ? t(lang, "Update Expense", "আপডেট করুন")
                  : t(lang, "Save Expense", "সেভ করুন")}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t(lang, "Delete Expense?", "খরচ মুছে ফেলবেন?")}
        description={t(
          lang,
          `Remove "${deleteTarget?.title ?? ""}" (${formatTaka(deleteTarget?.amount ?? 0, lang)})?`,
          `"${deleteTarget?.title ?? ""}" মুছে ফেলতে চান?`
        )}
        confirmLabel={t(lang, "Delete", "মুছে ফেলুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={deleting}
      />
    </div>
  );
}
