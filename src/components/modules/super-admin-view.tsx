"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  LayoutDashboard,
  Building2,
  CreditCard,
  Layers,
  Banknote,
  FileText,
  TrendingUp,
  Store,
  UserCog,
  History,
  Settings,
  Lock,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { fetchActivityLogs } from "@/lib/data/admin-store";
import {
  DEFAULT_PLATFORM_SETTINGS,
  fetchAdminUsersTeam,
  fetchPlatformInvoices,
  fetchPlatformPayments,
  fetchPlatformSettings,
  fetchSaasBusinesses,
  fetchSaasSubscriptions,
  fetchSubscriptionPlans,
} from "@/lib/data/saas-admin-store";
import { t } from "@/lib/i18n";
import type {
  ActivityAction,
  ActivityLog,
  AdminRoleRecord,
  PlatformInvoice,
  PlatformPayment,
  PlatformSettings,
  SaasBusinessSummary,
  SaasSubscription,
  SubscriptionPlan,
} from "@/lib/types";
import {
  SaasOverviewSection,
  SaasRevenueSection,
} from "./super-admin/overview-and-revenue";
import { SaasBusinessesSection } from "./super-admin/businesses-section";
import {
  SaasPlansSection,
  SaasSubscriptionsSection,
} from "./super-admin/subscriptions-and-plans";
import {
  SaasInvoicesSection,
  SaasPaymentsSection,
} from "./super-admin/billing-section";
import {
  SaasActivityLogsSection,
  SaasAdminsSection,
  SaasPosOverviewSection,
  SaasSettingsSection,
} from "./super-admin/pos-and-governance";

type SaasTab =
  | "overview"
  | "businesses"
  | "subscriptions"
  | "plans"
  | "payments"
  | "invoices"
  | "revenue"
  | "pos_overview"
  | "admin_users"
  | "logs"
  | "settings";

const TABS: Array<{ id: SaasTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "businesses", label: "Businesses", icon: Building2 },
  { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
  { id: "plans", label: "Plans", icon: Layers },
  { id: "payments", label: "Payments", icon: Banknote },
  { id: "invoices", label: "Invoices", icon: FileText },
  { id: "revenue", label: "Revenue", icon: TrendingUp },
  { id: "pos_overview", label: "POS Overview", icon: Store },
  { id: "admin_users", label: "Admin Users", icon: UserCog },
  { id: "logs", label: "Activity Logs", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

export function SuperAdminView() {
  const {
    lang,
    mode,
    loading,
    profile,
    isSuperAdmin,
    appSettings,
    setAppSettings,
    notify,
  } = useApp();

  const [tab, setTab] = useState<SaasTab>("overview");
  const [dataLoading, setDataLoading] = useState(false);
  const [businesses, setBusinesses] = useState<SaasBusinessSummary[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<SaasSubscription[]>([]);
  const [invoices, setInvoices] = useState<PlatformInvoice[]>([]);
  const [payments, setPayments] = useState<PlatformPayment[]>([]);
  const [admins, setAdmins] = useState<AdminRoleRecord[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  );
  const [posTenantId, setPosTenantId] = useState<string>("");

  // Logs filter state
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logAction, setLogAction] = useState<ActivityAction | "all">("all");
  const [logTable, setLogTable] = useState("all");
  const [logEmail, setLogEmail] = useState("");
  const [logFrom, setLogFrom] = useState("");
  const [logTo, setLogTo] = useState("");

  const canAccess = mode === "preview" || isSuperAdmin;

  const loadAll = useCallback(async () => {
    setDataLoading(true);
    try {
      const [biz, pl, subs, inv, pay, adm, set] = await Promise.all([
        fetchSaasBusinesses(),
        fetchSubscriptionPlans(),
        fetchSaasSubscriptions(),
        fetchPlatformInvoices(),
        fetchPlatformPayments(),
        fetchAdminUsersTeam(),
        fetchPlatformSettings(),
      ]);
      setBusinesses(biz);
      setPlans(pl);
      setSubscriptions(subs);
      setInvoices(inv);
      setPayments(pay);
      setAdmins(adm);
      setPlatformSettings(set);
      if (!posTenantId && biz[0]?.id) setPosTenantId(biz[0].id);
    } catch (err) {
      notify(
        "error",
        err instanceof Error
          ? err.message
          : "Run migration 005_saas_super_admin_platform.sql to enable all SaaS tables."
      );
    } finally {
      setDataLoading(false);
    }
  }, [notify, posTenantId]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const list = await fetchActivityLogs({
        action: logAction,
        table: logTable,
        email: logEmail,
        fromDate: logFrom,
        toDate: logTo,
      });
      setLogs(list);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load logs");
    } finally {
      setLogsLoading(false);
    }
  }, [logAction, logTable, logEmail, logFrom, logTo, notify]);

  useEffect(() => {
    if (loading || !canAccess) return;
    queueMicrotask(() => {
      void loadAll();
      void loadLogs();
    });
  }, [loading, canAccess, loadAll, loadLogs]);

  if (loading) {
    return (
      <div className="surface-card p-8 max-w-lg mx-auto text-center space-y-3 mt-10">
        <div className="h-5 w-40 rounded bg-[#e3e6de] mx-auto animate-pulse" />
        <div className="h-4 w-64 rounded bg-[#eff1ec] mx-auto animate-pulse" />
      </div>
    );
  }

  if (!canAccess) {
    return (
      <div className="surface-card p-8 max-w-lg mx-auto text-center space-y-3 mt-10">
        <div className="w-12 h-12 rounded-2xl bg-[#fdecea] text-[#b42318] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-extrabold text-[#17201c]">
          {t(lang, "Access Restricted", "প্রবেশাধিকার সংরক্ষিত")}
        </h1>
        <p className="text-sm text-[#536058]">
          {t(
            lang,
            "Only authorized SaaS Super Admin / Admin accounts can access this control panel.",
            "শুধুমাত্র অনুমোদিত সুপার অ্যাডমিন অ্যাকাউন্ট এই প্যানেলটি দেখতে পারবেন।"
          )}
        </p>
        {profile.auth_email && (
          <p className="text-xs text-[#76827a]">
            {t(lang, "Signed in as:", "লগইন করা অ্যাকাউন্ট:")}{" "}
            <span className="font-semibold text-[#17201c]">{profile.auth_email}</span>
          </p>
        )}
        <div className="pt-2">
          <Link href="/" className="btn-primary">
            <ArrowLeft className="w-4 h-4" />
            {t(lang, "Back to Dashboard", "ড্যাশবোর্ডে ফিরুন")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--brand)]" />
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
              {platformSettings.platform_name} SaaS Control Panel
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
            {t(
              lang,
              "Platform oversight for tenants, subscriptions, billing, payments, POS analytics, RBAC & settings.",
              "ব্যবসা, সাবস্ক্রিপশন, বিলিং, পেমেন্ট, POS বিশ্লেষণ ও প্ল্যাটফর্ম সেটিংস।"
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mode === "preview" && <Badge tone="warning">Preview Simulation</Badge>}
          <button
            type="button"
            disabled={dataLoading}
            onClick={() => {
              void loadAll();
              void loadLogs();
            }}
            className="btn-secondary !min-h-[40px]"
          >
            <RefreshCw className={`w-4 h-4 ${dataLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Horizontal / Responsive Section Tabs (All 11 Dedicated Sections) */}
      <div className="surface-card p-1.5 overflow-x-auto no-print">
        <div className="flex items-center gap-1 min-w-max">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                id={`saas-tab-${id}`}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer min-h-[40px] ${
                  active
                    ? "bg-[var(--brand)] text-white"
                    : "text-[#536058] hover:bg-[#eff1ec] hover:text-[#17201c]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Section */}
      {tab === "overview" && (
        <SaasOverviewSection
          lang={lang}
          businesses={businesses}
          subscriptions={subscriptions}
          plans={plans}
          invoices={invoices}
          payments={payments}
          onNavigate={(next) => setTab(next)}
        />
      )}

      {tab === "businesses" && (
        <SaasBusinessesSection
          lang={lang}
          businesses={businesses}
          logs={logs}
          onRefresh={loadAll}
          onInspectPos={(id) => {
            setPosTenantId(id);
            setTab("pos_overview");
          }}
          notify={notify}
        />
      )}

      {tab === "subscriptions" && (
        <SaasSubscriptionsSection
          lang={lang}
          businesses={businesses}
          plans={plans}
          subscriptions={subscriptions}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "plans" && (
        <SaasPlansSection
          lang={lang}
          plans={plans}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "payments" && (
        <SaasPaymentsSection
          lang={lang}
          businesses={businesses}
          invoices={invoices}
          payments={payments}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "invoices" && (
        <SaasInvoicesSection
          lang={lang}
          businesses={businesses}
          invoices={invoices}
          platformSettings={platformSettings}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "revenue" && (
        <SaasRevenueSection
          lang={lang}
          subscriptions={subscriptions}
          invoices={invoices}
          payments={payments}
        />
      )}

      {tab === "pos_overview" && (
        <SaasPosOverviewSection
          lang={lang}
          businesses={businesses}
          initialTenantId={posTenantId}
          notify={notify}
        />
      )}

      {tab === "admin_users" && (
        <SaasAdminsSection
          admins={admins}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "logs" && (
        <SaasActivityLogsSection
          logs={logs}
          loading={logsLoading}
          logAction={logAction}
          setLogAction={setLogAction}
          logTable={logTable}
          setLogTable={setLogTable}
          logEmail={logEmail}
          setLogEmail={setLogEmail}
          logFrom={logFrom}
          setLogFrom={setLogFrom}
          logTo={logTo}
          setLogTo={setLogTo}
          onFilter={() => void loadLogs()}
        />
      )}

      {tab === "settings" && (
        <SaasSettingsSection
          platformSettings={platformSettings}
          setPlatformSettings={setPlatformSettings}
          appSettings={appSettings}
          setAppSettings={setAppSettings}
          notify={notify}
        />
      )}
    </div>
  );
}
