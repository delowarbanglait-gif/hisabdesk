"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, CheckCircle2, Info, Languages } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "@/components/providers/app-provider";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { t } from "@/lib/i18n";

export default function ForgotPasswordPage() {
  const { lang, toggleLang } = useApp();
  const supabaseReady = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabaseReady) {
      setErrorMsg(
        t(
          lang,
          "Supabase is not configured in this environment. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to send real reset emails.",
          "Supabase কনফিগার করা হয়নি। রিসেট ইমেইল পাঠাতে Supabase ভেরিয়েবল সেট করুন।"
        )
      );
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg(t(lang, "Enter a valid email address.", "সঠিক ইমেইল লিখুন।"));
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?type=recovery&next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(lang, "Could not send password reset email.", "রিসেট ইমেইল পাঠানো যায়নি।")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-[#536058] hover:text-[#17201c]">
            <ArrowLeft className="w-4 h-4" />
            <span>{t(lang, "Back to Sign In", "লগইনে ফিরুন")}</span>
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className="btn-secondary !min-h-[40px] !py-1.5 !px-3 !text-xs"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === "en" ? "বাংলা" : "EN"}
          </button>
        </div>

        <div className="surface-card p-6 space-y-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#17201c]">
              {t(lang, "Forgot Password?", "পাসওয়ার্ড ভুলে গেছেন?")}
            </h1>
            <p className="text-xs sm:text-sm text-[#536058] mt-1 leading-relaxed">
              {t(
                lang,
                "Enter your registered email address and we will send a secure password reset link.",
                "আপনার নিবন্ধিত ইমেইল লিখুন। আমরা পাসওয়ার্ড রিসেট লিংক পাঠিয়ে দেব।"
              )}
            </p>
          </div>

          {!supabaseReady && (
            <div className="rounded-xl border border-[#f0d8a8] bg-[#fdf3e3] p-3 text-xs text-[#7c4905] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {t(
                  lang,
                  "Preview mode: Supabase Authentication is not connected here.",
                  "প্রিভিউ মোড: এখানে Supabase সংযুক্ত নেই।"
                )}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-3.5 py-2.5 text-xs text-[#b42318]">
              {errorMsg}
            </div>
          )}

          {sent ? (
            <div className="rounded-xl border border-[#b7dfd0] bg-[#e9f4ef] p-4 space-y-2 text-xs text-[#0c5540]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t(lang, "Check Your Email", "আপনার ইমেইল চেক করুন")}</span>
              </div>
              <p className="leading-relaxed">
                {t(
                  lang,
                  "If an account exists for that email address, a password reset link has been sent. Open the link to choose a new password.",
                  "এই ইমেইলে অ্যাকাউন্ট থাকলে একটি রিসেট লিংক পাঠানো হয়েছে। লিংকে ক্লিক করে নতুন পাসওয়ার্ড সেট করুন।"
                )}
              </p>
              <div className="pt-1">
                <Link href="/login" className="btn-primary w-full !min-h-[44px]">
                  {t(lang, "Return to Sign In", "লগইন পেজে ফিরুন")}
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="field-label" htmlFor="forgot-email">
                  {t(lang, "Registered Email Address", "নিবন্ধিত ইমেইল")} *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="forgot-email"
                    type="email"
                    className="field-input !pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@shop.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full min-h-[46px]"
              >
                {busy
                  ? t(lang, "Sending...", "পাঠানো হচ্ছে...")
                  : t(lang, "Send Reset Link", "রিসেট লিংক পাঠান")}
              </button>
            </form>
          )}
        </div>

        <DeveloperFooter compact />
      </div>
    </div>
  );
}
