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

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_URL.length > 0 &&
    SUPABASE_ANON_KEY.length > 0 &&
    !SUPABASE_URL.includes("your-project-ref") &&
    !SUPABASE_ANON_KEY.includes("your-supabase-anon-key")
  );
}
