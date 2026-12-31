export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * UI visibility hint only. True authorization is ALWAYS enforced server-side
 * in PostgreSQL via public.is_super_admin(), RLS policies, and SECURITY DEFINER RPCs.
 */
export const SUPER_ADMIN_EMAIL = "banglait.web@gmail.com";

export function isSuperAdminEmail(email?: string | null): boolean {
  return (email ?? "").trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

/**
 * Checks the primary Super Admin email or server-managed app_metadata.role.
 * Never pass user-editable user_metadata here.
 */
export function isSuperAdminUser(
  email?: string | null,
  appMetadataRole?: string | null
): boolean {
  return (
    isSuperAdminEmail(email) ||
    (appMetadataRole ?? "").trim().toLowerCase() === "super_admin"
  );
}

export const ALL_ADMIN_PERMISSIONS = [
  { key: "overview", label: "Platform Overview" },
  { key: "businesses", label: "Businesses Management" },
  { key: "owners", label: "Owner Account Controls" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "plans", label: "Subscription Plans" },
  { key: "payments", label: "Payments & Refunds" },
  { key: "invoices", label: "Platform Invoices" },
  { key: "revenue", label: "Revenue Analytics" },
  { key: "pos_overview", label: "Tenant POS Overview" },
  { key: "admin_users", label: "Admin Roles & Team" },
  { key: "logs", label: "Activity & Audit Logs" },
  { key: "settings", label: "Platform Settings" },
] as const;

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_URL.length > 0 &&
    SUPABASE_ANON_KEY.length > 0 &&
    !SUPABASE_URL.includes("your-project-ref") &&
    !SUPABASE_ANON_KEY.includes("your-supabase-anon-key")
  );
}
