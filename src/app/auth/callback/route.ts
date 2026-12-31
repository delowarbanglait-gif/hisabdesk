import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const type = searchParams.get("type");
  const errorCode = searchParams.get("error");
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/`);
  }

  if (errorCode) {
    if (safeNext.startsWith("/reset-password") || type === "recovery") {
      return NextResponse.redirect(`${origin}/reset-password?error=link_expired`);
    }
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      if (type === "email_change") {
        return NextResponse.redirect(`${origin}/account?email_changed=1`);
      }
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
    if (safeNext.startsWith("/reset-password") || type === "recovery") {
      return NextResponse.redirect(`${origin}/reset-password?error=link_expired`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
