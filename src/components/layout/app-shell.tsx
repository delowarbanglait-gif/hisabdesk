"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ReceiptText,
  Wallet,
  ShoppingBag,
  BarChart3,
  Languages,
  Download,
  LogOut,
  Building2,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { NAV_LABELS, t } from "@/lib/i18n";
import { Modal } from "@/components/ui/modal";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { getFirstZodError, profileSchema } from "@/lib/validation";

const NAV_ITEMS = [
  { key: "dashboard" as const, href: "/", icon: LayoutDashboard },
  { key: "products" as const, href: "/products", icon: Package },
  { key: "sales" as const, href: "/sales", icon: ReceiptText },
  { key: "expenses" as const, href: "/expenses", icon: Wallet },
  { key: "orders" as const, href: "/orders", icon: ShoppingBag },
  { key: "reports" as const, href: "/reports", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    lang,
    toggleLang,
    mode,
    isSuperAdmin,
    profile,
    saveProfile,
    signOut,
    resetDemo,
    notify,
    loading,
    error,
    refresh,
  } = useApp();

  const [canInstall, setCanInstall] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [bName, setBName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [bPhone, setBPhone] = useState("");
  const [bAddress, setBAddress] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCanInstall(Boolean(window.__hisabdeskInstallPrompt));
    };
    sync();
    window.addEventListener("hisabdesk:installable", sync);
    window.addEventListener("hisabdesk:installed", sync);
    return () => {
      window.removeEventListener("hisabdesk:installable", sync);
      window.removeEventListener("hisabdesk:installed", sync);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = window.__hisabdeskInstallPrompt;
    if (promptEvent) {
      await promptEvent.prompt();
      window.__hisabdeskInstallPrompt = null;
      setCanInstall(false);
      return;
    }
    setInstallHelpOpen(true);
  };

  const openProfileModal = () => {
    setBName(profile.business_name);
    setOwnerName(profile.owner_name);
    setBPhone(profile.phone);
    setBAddress(profile.address);
    setProfileOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse({
      business_name: bName,
      owner_name: ownerName,
      phone: bPhone,
      address: bAddress,
    });
    if (!parsed.success) {
      notify("error", getFirstZodError(parsed.error));
      return;
    }
    setSavingProfile(true);
    try {
      await saveProfile(parsed.data);
      setProfileOpen(false);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSavingProfile(false);
    }
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-screen flex bg-[#f6f7f4] text-[#17201c]">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 shrink-0 bg-white border-r border-[#e3e6de] sticky top-0 h-screen no-print">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-[#e3e6de]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="HisabDesk"
            className="w-9 h-9 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <div className="font-extrabold text-base tracking-tight text-[#17201c] leading-none">
              HisabDesk
            </div>
            <div className="text-[11px] font-medium text-[#536058] mt-1 truncate">
              {t(lang, profile.business_name || "হিসাবডেস্ক", profile.business_name || "হিসাবডেস্ক")}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 flex flex-col gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ key, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={key}
                href={href}
                id={`nav-${key}`}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#e9f4ef] text-[#0c5540]"
                    : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.3 : 2} />
                <span>{lang === "bn" ? NAV_LABELS[key].bn : NAV_LABELS[key].en}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#e3e6de] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={toggleLang}
            id="btn-lang-toggle-sidebar"
            className="flex items-center justify-between w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Languages className="w-4 h-4" />
              {t(lang, "Language", "ভাষা")}
            </span>
            <span className="rounded-md bg-[#eff1ec] px-2 py-0.5 text-[11px] text-[#0f6a4f] font-bold">
              {lang === "en" ? "বাংলা" : "EN"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleInstallClick}
            id="btn-install-pwa"
            className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#0c5540] bg-[#e9f4ef] hover:bg-[#d8ede4] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {canInstall
                ? t(lang, "Install App", "অ্যাপ ইনস্টল")
                : t(lang, "Add to Home Screen", "হোম স্ক্রিনে রাখুন")}
            </span>
          </button>

          {(isSuperAdmin || mode === "preview") && (
            <Link
              href="/super-admin"
              id="nav-super-admin"
              className={`flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                isActive("/super-admin")
                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">{t(lang, "Super Admin", "সুপার অ্যাডমিন")}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={openProfileModal}
            className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            <span className="truncate">{t(lang, "Invoice Header", "ইনভয়েস তথ্য")}</span>
          </button>

          {mode === "supabase" ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fdecea] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t(lang, "Sign Out", "লগ আউট")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void resetDemo()}
              className="flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#9a5b06] hover:bg-[#fdf3e3] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t(lang, "Reset Preview Data", "প্রিভিউ ডেটা রিসেট")}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#e3e6de] px-3.5 py-2.5 pt-safe flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="HisabDesk"
              className="w-8 h-8 rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <div className="font-extrabold text-sm tracking-tight leading-none text-[#17201c] truncate">
                {profile.business_name || "HisabDesk"}
              </div>
              <div className="text-[11px] text-[#536058] mt-0.5 leading-none">
                HisabDesk · হিসাবডেস্ক
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              id="btn-lang-toggle-mobile"
              className="rounded-lg border border-[#e3e6de] bg-[#f6f7f4] px-2.5 py-1.5 text-[11px] font-bold text-[#0f6a4f] cursor-pointer"
            >
              {lang === "en" ? "বাংলা" : "EN"}
            </button>
            <button
              type="button"
              onClick={handleInstallClick}
              aria-label="Install app"
              className="p-1.5 rounded-lg border border-[#e3e6de] bg-[#e9f4ef] text-[#0f6a4f] cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={openProfileModal}
              aria-label="Business profile"
              className="p-1.5 rounded-lg border border-[#e3e6de] bg-white text-[#536058] cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Preview Notice Banner (Only when Supabase env vars are not configured yet) */}
        {mode === "preview" && (
          <div className="bg-[#fdf3e3] border-b border-[#f0d8a8] px-4 py-2 text-xs text-[#7c4905] flex flex-wrap items-center justify-between gap-2 no-print">
            <span>
              <strong>{t(lang, "Local Preview Mode:", "লোকাল প্রিভিউ মোড:")}</strong>{" "}
              {t(
                lang,
                "Changes are saved in this browser. Connect Supabase env vars in Vercel for live cloud auth & database.",
                "পরিবর্তনগুলো এই ব্রাউজারে সেভ হচ্ছে। লাইভ ক্লাউড ডেটাবেসের জন্য Vercel-এ Supabase এনভায়রনমেন্ট ভেরিয়েবল যুক্ত করুন।"
              )}
            </span>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
          {error && (
            <div className="mb-4 rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-4 py-3 text-sm text-[#b42318] flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void refresh()}
                className="btn-secondary !py-1 !px-3 !text-xs shrink-0"
              >
                {t(lang, "Retry", "পুনরায়")}
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col gap-4 animate-pulse">
              <div className="h-8 w-48 rounded-lg bg-[#e3e6de]" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 rounded-2xl bg-white border border-[#e3e6de]" />
                ))}
              </div>
              <div className="h-64 rounded-2xl bg-white border border-[#e3e6de]" />
            </div>
          ) : (
            children
          )}
        </main>

        <DeveloperFooter />
      </div>

      {/* Mobile Bottom Navigation (Strictly 6 Modules) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#e3e6de] pb-safe no-print"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-6 gap-0.5 px-1 pt-1.5 pb-1">
          {NAV_ITEMS.map(({ key, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={key}
                href={href}
                id={`mnav-${key}`}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-0.5 min-h-[48px] transition-colors ${
                  active
                    ? "text-[#0f6a4f] bg-[#e9f4ef]"
                    : "text-[#536058] hover:bg-[#eff1ec]"
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[10px] font-semibold mt-0.5 leading-tight truncate max-w-full">
                  {lang === "bn" ? NAV_LABELS[key].shortBn : NAV_LABELS[key].en}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Invoice Header / Shop Info Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={t(lang, "Business Invoice Header", "ব্যবসার ইনভয়েস তথ্য")}
        subtitle={t(
          lang,
          "Shown on WhatsApp receipts and printable invoices.",
          "হোয়াটসঅ্যাপ রসিদ ও প্রিন্ট ইনভয়েসে এটি দেখানো হবে।"
        )}
        size="sm"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="field-label" htmlFor="prof-bname">
              {t(lang, "Business / Shop Name", "দোকান বা ব্যবসার নাম")} *
            </label>
            <input
              id="prof-bname"
              className="field-input"
              value={bName}
              onChange={(e) => setBName(e.target.value)}
              placeholder="e.g. GreenMart BD"
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="prof-owner">
              {t(lang, "Owner Name", "মালিকের নাম")}
            </label>
            <input
              id="prof-owner"
              className="field-input"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g. Rahim Uddin"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="prof-phone">
              {t(lang, "Phone / WhatsApp Number", "মোবাইল / হোয়াটসঅ্যাপ নম্বর")}
            </label>
            <input
              id="prof-phone"
              className="field-input"
              value={bPhone}
              onChange={(e) => setBPhone(e.target.value)}
              placeholder="01711-000000"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="prof-addr">
              {t(lang, "Address", "ঠিকানা")}
            </label>
            <input
              id="prof-addr"
              className="field-input"
              value={bAddress}
              onChange={(e) => setBAddress(e.target.value)}
              placeholder="Mirpur 10, Dhaka"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              className="btn-secondary"
            >
              {t(lang, "Cancel", "বাতিল")}
            </button>
            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? "..." : t(lang, "Save Details", "সেভ করুন")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add to Home Screen Guide Modal */}
      <Modal
        open={installHelpOpen}
        onClose={() => setInstallHelpOpen(false)}
        title={t(lang, "Install HisabDesk App", "হোম স্ক্রিনে ইনস্টল করুন")}
        size="sm"
      >
        <div className="space-y-3 text-sm text-[#536058]">
          <div className="rounded-xl bg-[#f6f7f4] border border-[#e3e6de] p-3.5">
            <div className="font-bold text-[#17201c] mb-1">
              iPhone / iPad (Safari)
            </div>
            <p className="text-xs leading-relaxed">
              {t(
                lang,
                'Tap the Share icon at the bottom of Safari, then select "Add to Home Screen" → "Add".',
                'Safari-এর নিচের Share আইকনে ট্যাপ করুন, তারপর "Add to Home Screen" নির্বাচন করে "Add" চাপুন।'
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[#f6f7f4] border border-[#e3e6de] p-3.5">
            <div className="font-bold text-[#17201c] mb-1">
              Android (Chrome)
            </div>
            <p className="text-xs leading-relaxed">
              {t(
                lang,
                'Tap the three-dot menu (⋮) in Chrome, then tap "Install app" or "Add to Home screen".',
                'Chrome-এর তিন ডট (⋮) মেনুতে ট্যাপ করুন, তারপর "Install app" বা "Add to Home screen" চাপুন।'
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[#f6f7f4] border border-[#e3e6de] p-3.5">
            <div className="font-bold text-[#17201c] mb-1">
              Desktop (Chrome / Edge)
            </div>
            <p className="text-xs leading-relaxed">
              {t(
                lang,
                "Click the install icon in the browser address bar to launch HisabDesk as a standalone app.",
                "ব্রাউজার অ্যাড্রেস বারের ইনস্টল আইকনে ক্লিক করে আলাদা অ্যাপ হিসেবে ব্যবহার করুন।"
              )}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
