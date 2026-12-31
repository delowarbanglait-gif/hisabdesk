"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, CheckCircle2, Info, Languages } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "@/components/providers/app-provider";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { recordLoginActivity } from "@/lib/data/admin-store";
import { t } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { lang, toggleLang, notify } = useApp();
  const supabaseReady = isSupabaseConfigured();

  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reset") === "success") {
      queueMicrotask(() => {
        setMessage(
          t(
            lang,
            "Your password has been updated. Please sign in with your new password.",
            "আপনার পাসওয়ার্ড আপডেট হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।"
          )
        );
      });
    } else if (params.get("error") === "auth_callback_failed") {
      queueMicrotask(() => {
        setErrorMsg(
          t(
            lang,
            "The verification link is invalid or has expired. Please try again.",
            "যাচাই লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ। অনুগ্রহ করে আবার চেষ্টা করুন।"
          )
        );
      });
    }
  }, [lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);

    if (!supabaseReady) {
      setErrorMsg(
        t(
          lang,
          "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable live login.",
          "Supabase কনফিগার করা হয়নি। লাইভ লগইন চালু করতে এনভায়রনমেন্ট ভেরিয়েবল যুক্ত করুন।"
        )
      );
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        t(lang, "Password must be at least 6 characters.", "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।")
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        await recordLoginActivity();
        router.push("/");
        router.refresh();
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              business_name: businessName.trim() || "HisabDesk Store",
              phone: phone.trim(),
            },
          },
        });
        if (error) throw error;
        setMessage(
          t(
            lang,
            "Account created! Check your email to verify your account, or sign in if email confirmation is disabled.",
            "অ্যাকাউন্ট তৈরি হয়েছে! ইমেইল যাচাই করুন অথবা সরাসরি লগইন করুন।"
          )
        );
        notify("success", t(lang, "Account created!", "অ্যাকাউন্ট তৈরি হয়েছে!"));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="HisabDesk"
              className="w-10 h-10 rounded-xl shadow-sm"
            />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#17201c] leading-none">
                HisabDesk
              </h1>
              <p className="text-xs font-medium text-[#536058] mt-1">
                হিসাবডেস্ক · {t(lang, "Business Made Simple", "সহজ ব্যবসা হিসাব")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLang}
            className="btn-secondary !py-1.5 !px-3 !text-xs"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === "en" ? "বাংলা" : "EN"}
          </button>
        </div>

        {/* Auth Card */}
        <div className="surface-card p-6 space-y-5 shadow-xs">
          <div className="grid grid-cols-2 rounded-xl bg-[#f6f7f4] p-1 border border-[#e3e6de]">
            <button
              type="button"
              onClick={() => {
                setAuthMode("signin");
                setErrorMsg(null);
                setMessage(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                authMode === "signin"
                  ? "bg-white text-[#0f6a4f] shadow-xs"
                  : "text-[#536058]"
              }`}
            >
              {t(lang, "Sign In", "লগইন")}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("signup");
                setErrorMsg(null);
                setMessage(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                authMode === "signup"
                  ? "bg-white text-[#0f6a4f] shadow-xs"
                  : "text-[#536058]"
              }`}
            >
              {t(lang, "Create Account", "নতুন অ্যাকাউন্ট")}
            </button>
          </div>

          {!supabaseReady && (
            <div className="rounded-xl border border-[#f0d8a8] bg-[#fdf3e3] p-3 text-xs text-[#7c4905] space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                {t(lang, "Supabase Not Connected Yet", "Supabase এখনও সংযুক্ত হয়নি")}
              </div>
              <p className="leading-relaxed">
                {t(
                  lang,
                  "Set NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel to enable live cloud authentication.",
                  "লাইভ লগইনের জন্য Vercel-এ Supabase এনভায়রনমেন্ট ভেরিয়েবল সেট করুন।"
                )}
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-1 font-bold text-[#0c5540] hover:underline pt-0.5"
              >
                {t(lang, "Open Local Preview Mode", "লোকাল প্রিভিউ খুলুন")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-3.5 py-2.5 text-xs text-[#b42318]">
              {errorMsg}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-[#b7dfd0] bg-[#e9f4ef] px-3.5 py-2.5 text-xs text-[#0c5540] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authMode === "signup" && (
              <>
                <div>
                  <label className="field-label" htmlFor="auth-bname">
                    {t(lang, "Business / Shop Name", "দোকান বা ব্যবসার নাম")} *
                  </label>
                  <input
                    id="auth-bname"
                    className="field-input"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="GreenMart BD"
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="auth-phone">
                    {t(lang, "Phone Number", "মোবাইল নম্বর")}
                  </label>
                  <input
                    id="auth-phone"
                    className="field-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                  />
                </div>
              </>
            )}

            <div>
              <label className="field-label" htmlFor="auth-email">
                {t(lang, "Email Address", "ইমেইল")} *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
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

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="field-label !mb-0" htmlFor="auth-password">
                  {t(lang, "Password", "পাসওয়ার্ড")} *
                </label>
                {authMode === "signin" && (
                  <Link
                    href="/forgot-password"
                    id="link-forgot-password"
                    className="text-xs font-semibold text-[var(--brand)] hover:underline"
                  >
                    {t(lang, "Forgot Password?", "পাসওয়ার্ড ভুলে গেছেন?")}
                  </Link>
                )}
              </div>
              <div className="relative mt-1">
                <Lock className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  className="field-input !pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full !py-2.5"
            >
              {busy
                ? "..."
                : authMode === "signin"
                  ? t(lang, "Sign In", "লগইন করুন")
                  : t(lang, "Create Account", "অ্যাকাউন্ট খুলুন")}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-[#536058]">
          {t(
            lang,
            "Your business data is safe and protected",
            "আপনার ব্যবসার তথ্য নিরাপদে সুরক্ষিত"
          )}{" "}
          ·{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[var(--brand)] hover:underline"
          >
            {t(lang, "Privacy", "গোপনীয়তা নীতি")}
          </Link>
        </p>

        <DeveloperFooter compact />
      </div>
    </div>
  );
}
