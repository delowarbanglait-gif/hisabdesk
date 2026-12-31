"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Languages,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "@/components/providers/app-provider";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { evaluatePasswordStrength, isStrongPassword } from "@/lib/password-policy";
import { t } from "@/lib/i18n";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { lang, toggleLang } = useApp();
  const supabaseReady = isSupabaseConfigured();

  const [checking, setChecking] = useState(supabaseReady);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseReady) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "link_expired") {
      queueMicrotask(() => {
        setHasRecoverySession(false);
        setChecking(false);
        setErrorMsg(
          t(
            lang,
            "This password reset link is invalid or has expired. Please request a new link.",
            "এই পাসওয়ার্ড রিসেট লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ। অনুগ্রহ করে নতুন লিংক নিন।"
          )
        );
      });
      return;
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setHasRecoverySession(true);
        setChecking(false);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) {
          setHasRecoverySession(true);
        }
      })
      .finally(() => {
        setChecking(false);
      });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabaseReady, lang]);

  const checks = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isStrongPassword(password)) {
      setErrorMsg(
        t(
          lang,
          "Password must meet all security requirements below.",
          "পাসওয়ার্ডটি নিচের সকল নিরাপত্তা শর্ত পূরণ করতে হবে।"
        )
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(
        t(lang, "Passwords do not match.", "পাসওয়ার্ড দুটি মিলছে না।")
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      await supabase.auth.signOut({ scope: "local" });
      window.setTimeout(() => {
        router.replace("/login?reset=success");
      }, 1500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(lang, "Could not update password.", "পাসওয়ার্ড পরিবর্তন করা যায়নি।")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex justify-end">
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
              {t(lang, "Set New Password", "নতুন পাসওয়ার্ড সেট করুন")}
            </h1>
            <p className="text-xs sm:text-sm text-[#536058] mt-1">
              {t(
                lang,
                "Choose a strong password to protect your account.",
                "আপনার অ্যাকাউন্ট সুরক্ষিত রাখতে একটি শক্তিশালী পাসওয়ার্ড দিন।"
              )}
            </p>
          </div>

          {checking ? (
            <div className="py-6 text-center text-sm text-[#76827a]">
              {t(lang, "Verifying reset link...", "রিসেট লিংক যাচাই হচ্ছে...")}
            </div>
          ) : done ? (
            <div className="rounded-xl border border-[#b7dfd0] bg-[#e9f4ef] p-4 space-y-2 text-xs text-[#0c5540]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t(lang, "Password Updated!", "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!")}
                </span>
              </div>
              <p>
                {t(
                  lang,
                  "Redirecting you to the login page...",
                  "আপনাকে লগইন পেজে নিয়ে যাওয়া হচ্ছে..."
                )}
              </p>
              <Link href="/login?reset=success" className="btn-primary w-full !min-h-[44px] mt-2">
                {t(lang, "Go to Sign In", "লগইন করুন")}
              </Link>
            </div>
          ) : !supabaseReady || !hasRecoverySession ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] p-4 text-xs text-[#b42318] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">
                    {t(lang, "Invalid or Expired Link", "লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ")}
                  </div>
                  <p className="leading-relaxed">
                    {errorMsg ??
                      t(
                        lang,
                        "Open the latest password reset link from your email, or request a fresh one.",
                        "আপনার ইমেইলের সর্বশেষ রিসেট লিংকটি খুলুন অথবা নতুন লিংক অনুরোধ করুন।"
                      )}
                  </p>
                </div>
              </div>
              <Link href="/forgot-password" className="btn-primary w-full min-h-[44px]">
                {t(lang, "Request New Reset Link", "নতুন রিসেট লিংক চান")}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {errorMsg && (
                <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-3.5 py-2.5 text-xs text-[#b42318]">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="reset-new-password">
                  {t(lang, "New Password", "নতুন পাসওয়ার্ড")} *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-new-password"
                    type={showPass ? "text" : "password"}
                    className="field-input !pl-9 !pr-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#76827a] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="reset-confirm-password">
                  {t(lang, "Confirm New Password", "পাসওয়ার্ড নিশ্চিত করুন")} *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-confirm-password"
                    type={showPass ? "text" : "password"}
                    className="field-input !pl-9"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#f6f7f4] border border-[#e3e6de] p-3 grid grid-cols-2 gap-1.5 text-xs">
                {(
                  [
                    [checks.minLength, t(lang, "8+ characters", "৮+ অক্ষর")],
                    [checks.hasUpper, t(lang, "Uppercase letter", "বড় হাতের অক্ষর")],
                    [checks.hasLower, t(lang, "Lowercase letter", "ছোট হাতের অক্ষর")],
                    [checks.hasNumber, t(lang, "At least 1 number", "অন্তত ১টি সংখ্যা")],
                  ] as const
                ).map(([ok, label]) => (
                  <div
                    key={label}
                    className={`flex items-center gap-1.5 ${
                      ok ? "text-[#0c5540] font-semibold" : "text-[#76827a]"
                    }`}
                  >
                    {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    <span>{label}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full min-h-[46px]"
              >
                {busy
                  ? t(lang, "Updating...", "আপডেট হচ্ছে...")
                  : t(lang, "Update Password", "পাসওয়ার্ড আপডেট করুন")}
              </button>
            </form>
          )}
        </div>

        <DeveloperFooter compact />
      </div>
    </div>
  );
}
