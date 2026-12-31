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
  PanelLeftClose,
  PanelLeftOpen,
  Upload,
  Trash2,
  UserCog,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { NAV_LABELS, t } from "@/lib/i18n";
import { Modal } from "@/components/ui/modal";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { uploadShopLogo } from "@/lib/data/store";
import { getFirstZodError, profileSchema } from "@/lib/validation";
import type { PaperSize } from "@/lib/types";

const NAV_ITEMS = [
  { key: "dashboard" as const, href: "/", icon: LayoutDashboard },
  { key: "products" as const, href: "/products", icon: Package },
  { key: "sales" as const, href: "/sales", icon: ReceiptText },
  { key: "expenses" as const, href: "/expenses", icon: Wallet },
  { key: "orders" as const, href: "/orders", icon: ShoppingBag },
  { key: "reports" as const, href: "/reports", icon: BarChart3 },
];

const SIDEBAR_STORAGE_KEY = "hisabdesk_sidebar_collapsed_v1";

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

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [bName, setBName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [bPhone, setBPhone] = useState("");
  const [bEmail, setBEmail] = useState("");
  const [bAddress, setBAddress] = useState("");
  const [bLogoUrl, setBLogoUrl] = useState("");
  const [bFooterNote, setBFooterNote] = useState("");
  const [bPaperSize, setBPaperSize] = useState<PaperSize>("a6");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") {
        queueMicrotask(() => setSidebarCollapsed(true));
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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
    setBEmail(profile.email ?? "");
    setBAddress(profile.address);
    setBLogoUrl(profile.logo_url ?? "");
    setBFooterNote(profile.footer_note ?? "");
    setBPaperSize(profile.default_paper_size ?? "a6");
    setProfileOpen(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingLogo(true);
    try {
      const url = await uploadShopLogo(file);
      setBLogoUrl(url);
      notify("success", t(lang, "Logo ready. Click Save Settings.", "লোগো যুক্ত হয়েছে। সেভ বাটনে ট্যাপ করুন।"));
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Logo upload failed");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse({
      business_name: bName,
      owner_name: ownerName,
      phone: bPhone,
      email: bEmail,
      address: bAddress,
      logo_url: bLogoUrl,
      footer_note: bFooterNote,
      default_paper_size: bPaperSize,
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
      {/* Desktop / Tablet Collapsible Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col shrink-0 bg-white border-r border-[#e3e6de] sticky top-0 h-screen transition-[width] duration-200 ease-out no-print ${
          sidebarCollapsed ? "md:w-[72px]" : "md:w-60 lg:w-64"
        }`}
      >
        <div
          className={`py-4 flex items-center border-b border-[#e3e6de] ${
            sidebarCollapsed ? "justify-center px-2" : "justify-between px-4 gap-2"
          }`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? "justify-center" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="HisabDesk"
              className="w-9 h-9 rounded-xl shrink-0"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-extrabold text-base tracking-tight text-[#17201c] leading-none">
                  HisabDesk
                </div>
                <div className="text-[11px] font-medium text-[#536058] mt-1 truncate">
                  {profile.business_name || "হিসাবডেস্ক"}
                </div>
              </div>
            )}
          </div>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              id="btn-collapse-sidebar"
              aria-label={t(lang, "Collapse sidebar", "সাইডবার ছোট করুন")}
              title={t(lang, "Collapse sidebar", "সাইডবার ছোট করুন")}
              className="p-2 rounded-lg text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors shrink-0 cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-2.5 py-3 flex flex-col gap-1 overflow-y-auto" aria-label="Main navigation">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              id="btn-expand-sidebar"
              aria-label={t(lang, "Expand sidebar", "সাইডবার বড় করুন")}
              title={t(lang, "Expand sidebar", "সাইডবার বড় করুন")}
              className="flex items-center justify-center w-full rounded-xl py-2.5 mb-1 text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-[18px] h-[18px]" />
            </button>
          )}

          {NAV_ITEMS.map(({ key, href, icon: Icon }) => {
            const active = isActive(href);
            const label = lang === "bn" ? NAV_LABELS[key].bn : NAV_LABELS[key].en;
            return (
              <Link
                key={key}
                href={href}
                id={`nav-${key}`}
                title={sidebarCollapsed ? label : undefined}
                aria-label={label}
                className={`flex items-center rounded-xl py-2.5 min-h-[44px] text-sm font-semibold transition-colors ${
                  sidebarCollapsed ? "justify-center px-2" : "gap-3 px-3.5"
                } ${
                  active
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.3 : 2} />
                {!sidebarCollapsed && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#e3e6de] flex flex-col gap-1">
          <button
            type="button"
            onClick={toggleLang}
            id="btn-lang-toggle-sidebar"
            title={sidebarCollapsed ? t(lang, "Switch Language", "ভাষা পরিবর্তন") : undefined}
            aria-label={t(lang, "Switch Language", "ভাষা পরিবর্তন")}
            className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors cursor-pointer ${
              sidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
            }`}
          >
            {sidebarCollapsed ? (
              <Languages className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <span className="flex items-center gap-2">
                  <Languages className="w-4 h-4 shrink-0" />
                  {t(lang, "Language", "ভাষা")}
                </span>
                <span className="rounded-md bg-[#eff1ec] px-2 py-0.5 text-[11px] text-[var(--brand)] font-bold">
                  {lang === "en" ? "বাংলা" : "EN"}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleInstallClick}
            id="btn-install-pwa"
            title={
              sidebarCollapsed
                ? canInstall
                  ? t(lang, "Install App", "অ্যাপ ইনস্টল")
                  : t(lang, "Add to Home Screen", "হোম স্ক্রিনে রাখুন")
                : undefined
            }
            aria-label={t(lang, "Install App", "অ্যাপ ইনস্টল")}
            className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold text-[var(--brand-text)] bg-[var(--brand-soft)] hover:opacity-90 transition-opacity cursor-pointer ${
              sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && (
              <span className="truncate">
                {canInstall
                  ? t(lang, "Install App", "অ্যাপ ইনস্টল")
                  : t(lang, "Add to Home Screen", "হোম স্ক্রিনে রাখুন")}
              </span>
            )}
          </button>

          {(isSuperAdmin || mode === "preview") && (
            <Link
              href="/super-admin"
              id="nav-super-admin"
              title={sidebarCollapsed ? t(lang, "Super Admin", "সুপার অ্যাডমিন") : undefined}
              aria-label={t(lang, "Super Admin", "সুপার অ্যাডমিন")}
              className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold transition-colors ${
                sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
              } ${
                isActive("/super-admin")
                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && (
                <span className="truncate">{t(lang, "Super Admin", "সুপার অ্যাডমিন")}</span>
              )}
            </Link>
          )}

          <Link
            href="/account"
            id="nav-account-sidebar"
            title={sidebarCollapsed ? t(lang, "Account & Security", "অ্যাকাউন্ট ও নিরাপত্তা") : undefined}
            aria-label={t(lang, "Account & Security", "অ্যাকাউন্ট ও নিরাপত্তা")}
            className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold transition-colors ${
              sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
            } ${
              isActive("/account")
                ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
            }`}
          >
            <UserCog className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && (
              <span className="truncate">{t(lang, "Account & Security", "অ্যাকাউন্ট ও নিরাপত্তা")}</span>
            )}
          </Link>

          <button
            type="button"
            onClick={openProfileModal}
            id="btn-shop-settings-sidebar"
            title={sidebarCollapsed ? t(lang, "Shop Settings", "দোকানের তথ্য") : undefined}
            aria-label={t(lang, "Shop Settings", "দোকানের তথ্য")}
            className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c] transition-colors cursor-pointer ${
              sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && (
              <span className="truncate">{t(lang, "Shop Settings", "দোকানের তথ্য")}</span>
            )}
          </button>

          {mode === "supabase" ? (
            <button
              type="button"
              onClick={() => void signOut()}
              title={sidebarCollapsed ? t(lang, "Sign Out", "লগ আউট") : undefined}
              aria-label={t(lang, "Sign Out", "লগ আউট")}
              className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold text-[#b42318] hover:bg-[#fdecea] transition-colors cursor-pointer ${
                sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>{t(lang, "Sign Out", "লগ আউট")}</span>}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void resetDemo()}
              title={sidebarCollapsed ? t(lang, "Reset Preview Data", "প্রিভিউ ডেটা রিসেট") : undefined}
              aria-label={t(lang, "Reset Preview Data", "প্রিভিউ ডেটা রিসেট")}
              className={`flex items-center w-full rounded-xl min-h-[40px] text-xs font-semibold text-[#9a5b06] hover:bg-[#fdf3e3] transition-colors cursor-pointer ${
                sidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && (
                <span className="truncate">{t(lang, "Reset Preview Data", "প্রিভিউ ডেটা রিসেট")}</span>
              )}
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#e3e6de] px-safe py-2 pt-safe flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="HisabDesk"
              className="w-9 h-9 rounded-lg shrink-0"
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
              className="rounded-lg border border-[#e3e6de] bg-[#f6f7f4] px-3 min-h-[40px] text-xs font-bold text-[var(--brand)] cursor-pointer"
            >
              {lang === "en" ? "বাংলা" : "EN"}
            </button>
            <button
              type="button"
              onClick={handleInstallClick}
              aria-label="Install app"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#e3e6de] bg-[var(--brand-soft)] text-[var(--brand)] cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            {(isSuperAdmin || mode === "preview") && (
              <Link
                href="/super-admin"
                id="nav-super-admin-mobile"
                aria-label={t(lang, "Super Admin", "সুপার অ্যাডমিন")}
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#e3e6de] ${
                  isActive("/super-admin")
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "bg-white text-[#536058]"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </Link>
            )}
            <Link
              href="/account"
              id="nav-account-mobile"
              aria-label={t(lang, "Account & Security", "অ্যাকাউন্ট ও নিরাপত্তা")}
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#e3e6de] ${
                isActive("/account")
                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "bg-white text-[#536058]"
              }`}
            >
              <UserCog className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={openProfileModal}
              id="btn-shop-settings-mobile"
              aria-label="Shop settings"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#e3e6de] bg-white text-[#536058] cursor-pointer"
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
                "পরিবর্তনগুলো এই ব্রাউজারে সেভ হচ্ছে। লাইভ ক্লাউড ডেটাবেসের জন্য Supabase এনভায়রনমেন্ট ভেরিয়েবল যুক্ত করুন।"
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
                className="btn-secondary !py-1.5 !px-3 !text-xs shrink-0"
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

      {/* Mobile Bottom Navigation (6 Modules with Safe-Area & Large Tap Targets) */}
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
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-0.5 min-h-[52px] transition-colors ${
                  active
                    ? "text-[var(--brand)] bg-[var(--brand-soft)]"
                    : "text-[#536058] hover:bg-[#eff1ec]"
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[10.5px] font-semibold mt-0.5 leading-tight truncate max-w-full">
                  {lang === "bn" ? NAV_LABELS[key].shortBn : NAV_LABELS[key].en}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Shop & Invoice Settings Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={t(lang, "Shop & Invoice Settings", "দোকান ও ইনভয়েস সেটিংস")}
        subtitle={t(
          lang,
          "Shown on printable invoices (A6, A4, 80mm) and WhatsApp receipts.",
          "প্রিন্ট ইনভয়েস (A6, A4, 80mm) ও হোয়াটসঅ্যাপ রসিদে এটি দেখানো হবে।"
        )}
        size="md"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          {/* Shop Logo Upload */}
          <div className="flex items-center gap-3.5 rounded-xl border border-[#e3e6de] bg-[#f9faf8] p-3">
            {bLogoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={bLogoUrl}
                alt="Shop logo preview"
                className="w-16 h-16 rounded-xl object-contain bg-white border border-[#e3e6de] shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-white border border-dashed border-[#cdd3c7] flex items-center justify-center text-[#76827a] shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-xs font-bold text-[#17201c]">
                {t(lang, "Shop Logo", "দোকানের লোগো")}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary !min-h-[38px] !py-1.5 !px-3 !text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingLogo ? "..." : t(lang, "Upload Logo", "লোগো আপলোড")}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLogoUpload(e)}
                    className="sr-only"
                    disabled={uploadingLogo}
                  />
                </label>
                {bLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setBLogoUrl("")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#f5c2bd] bg-[#fdecea] px-2.5 min-h-[38px] text-xs font-semibold text-[#b42318] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, "Remove", "মুছুন")}</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#76827a]">
                {t(lang, "PNG, JPG or WebP (max 2MB)", "PNG, JPG অথবা WebP (সর্বোচ্চ ২MB)")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <label className="field-label" htmlFor="prof-email">
                {t(lang, "Shop Email (Invoice)", "দোকানের ইমেইল (ইনভয়েসে)")}
              </label>
              <input
                id="prof-email"
                type="email"
                className="field-input"
                value={bEmail}
                onChange={(e) => setBEmail(e.target.value)}
                placeholder="sales@yourshop.com"
              />
            </div>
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

          <div>
            <label className="field-label" htmlFor="prof-paper">
              {t(lang, "Default Invoice Print Size", "ডিফল্ট ইনভয়েস প্রিন্ট সাইজ")}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "a6", label: "A6", sub: t(lang, "1/4 A4 (Default)", "১/৪ পেজ") },
                  { id: "a4", label: "A4", sub: t(lang, "Full Page", "পূর্ণ পেজ") },
                  { id: "80mm", label: "80mm", sub: t(lang, "Thermal Slip", "রসিদ স্লিপ") },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setBPaperSize(sz.id)}
                  className={`rounded-xl border px-3 py-2 min-h-[48px] text-center transition-colors cursor-pointer ${
                    bPaperSize === sz.id
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                      : "border-[#e3e6de] bg-white text-[#536058]"
                  }`}
                >
                  <div className="text-sm font-bold leading-none">{sz.label}</div>
                  <div className="text-[11px] mt-1 leading-none">{sz.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="prof-footer">
              {t(lang, "Invoice Footer Note", "ইনভয়েস ফুটার নোট")}
            </label>
            <textarea
              id="prof-footer"
              rows={2}
              className="field-input"
              value={bFooterNote}
              onChange={(e) => setBFooterNote(e.target.value)}
              placeholder={t(
                lang,
                "e.g. Thank you for shopping with us. Goods can be exchanged within 7 days.",
                "যেমন: আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।"
              )}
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
            <button
              type="submit"
              disabled={savingProfile || uploadingLogo}
              id="btn-save-shop-settings"
              className="btn-primary"
            >
              {savingProfile ? "..." : t(lang, "Save Settings", "সেভ করুন")}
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
                'Tap the Share icon at the bottom of Safari, then select "Add to Home Screen" -> "Add".',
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
                'Tap the three-dot menu in Chrome, then tap "Install app" or "Add to Home screen".',
                'Chrome-এর তিন ডট মেনুতে ট্যাপ করুন, তারপর "Install app" বা "Add to Home screen" চাপুন।'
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
