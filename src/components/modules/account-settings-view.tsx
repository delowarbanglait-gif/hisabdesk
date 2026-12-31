"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Lock,
  ShieldCheck,
  LogOut,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Info,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { evaluatePasswordStrength, isStrongPassword } from "@/lib/password-policy";
import { t } from "@/lib/i18n";

type AccountTab = "profile" | "security";

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AccountSettingsView() {
  const router = useRouter();
  const { lang, mode, profile, refresh, signOut, notify } = useApp();
  const supabaseReady = isSupabaseConfigured();

  const [tab, setTab] = useState<AccountTab>("profile");
  const [accountMeta, setAccountMeta] = useState<{
    email: string;
    emailConfirmed: boolean;
    pendingEmail: string | null;
    createdAt: string | null;
    lastSignIn: string | null;
  }>({
    email: profile.auth_email || profile.email || "",
    emailConfirmed: true,
    pendingEmail: null,
    createdAt: null,
    lastSignIn: null,
  });

  // Change Email state
  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [passErr, setPassErr] = useState<string | null>(null);

  // Session sign-out all confirmation
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("email_changed") === "1") {
      queueMicrotask(() => {
        setEmailMsg(
          t(
            lang,
            "Your email address has been verified and updated.",
            "আপনার নতুন ইমেইল ঠিকানা যাচাই ও আপডেট হয়েছে।"
          )
        );
        void refresh();
      });
    }

    if (!supabaseReady) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      setAccountMeta({
        email: u.email ?? "",
        emailConfirmed: Boolean(u.email_confirmed_at),
        pendingEmail: u.new_email ?? null,
        createdAt: u.created_at ?? null,
        lastSignIn: u.last_sign_in_at ?? null,
      });
    });
  }, [supabaseReady, lang, refresh]);

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    setEmailErr(null);

    if (!supabaseReady) {
      setEmailErr(
        t(
          lang,
          "Email change requires live Supabase Authentication. Connect Supabase env vars first.",
          "ইমেইল পরিবর্তনের জন্য লাইভ Supabase সংযুক্ত থাকা প্রয়োজন।"
        )
      );
      return;
    }

    const cleanNew = newEmail.trim().toLowerCase();
    const currentEmail = (accountMeta.email || profile.auth_email || "").trim().toLowerCase();

    if (!cleanNew || !cleanNew.includes("@")) {
      setEmailErr(t(lang, "Enter a valid email address.", "সঠিক ইমেইল লিখুন।"));
      return;
    }

    if (cleanNew === currentEmail) {
      setEmailErr(
        t(
          lang,
          "The new email must be different from your current email address.",
          "নতুন ইমেইল বর্তমান ইমেইলের চেয়ে আলাদা হতে হবে।"
        )
      );
      return;
    }

    setEmailBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.updateUser(
        { email: cleanNew },
        {
          emailRedirectTo: `${window.location.origin}/auth/callback?type=email_change&next=/account`,
        }
      );

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("already") || lower.includes("exists") || lower.includes("duplicate")) {
          throw new Error(
            t(
              lang,
              "This email address is already registered to another account.",
              "এই ইমেইল ঠিকানাটি ইতিমধ্যে অন্য অ্যাকাউন্টে নিবন্ধিত।"
            )
          );
        }
        throw error;
      }

      setAccountMeta((prev) => ({
        ...prev,
        pendingEmail: data.user?.new_email ?? cleanNew,
      }));
      setNewEmail("");
      const successText = t(
        lang,
        "Verification sent! Confirm the link in your new email (and check your old email for the security change notification). Your login email updates once confirmed.",
        "যাচাই লিংক পাঠানো হয়েছে! নতুন ইমেইল থেকে নিশ্চিত করুন এবং পুরনো ইমেইলে নিরাপত্তা নোটিশ চেক করুন।"
      );
      setEmailMsg(successText);
      notify("success", t(lang, "Email confirmation sent", "ইমেইল নিশ্চিতকরণ লিংক পাঠানো হয়েছে"));
    } catch (err) {
      setEmailErr(
        err instanceof Error ? err.message : t(lang, "Could not update email.", "ইমেইল আপডেট করা যায়নি।")
      );
    } finally {
      setEmailBusy(false);
    }
  };

  const passChecks = evaluatePasswordStrength(newPassword);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    setPassErr(null);

    if (!supabaseReady) {
      setPassErr(
        t(
          lang,
          "Password change requires live Supabase Authentication. Connect Supabase env vars first.",
          "পাসওয়ার্ড পরিবর্তনের জন্য লাইভ Supabase সংযুক্ত থাকা প্রয়োজন।"
        )
      );
      return;
    }

    if (!currentPassword) {
      setPassErr(t(lang, "Enter your current password.", "আপনার বর্তমান পাসওয়ার্ড লিখুন।"));
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setPassErr(
        t(
          lang,
          "New password must meet all security requirements below.",
          "নতুন পাসওয়ার্ড নিচের সকল নিরাপত্তা শর্ত পূরণ করতে হবে।"
        )
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr(t(lang, "New passwords do not match.", "নতুন পাসওয়ার্ড দুটি মিলছে না।"));
      return;
    }
    if (newPassword === currentPassword) {
      setPassErr(
        t(
          lang,
          "New password must be different from your current password.",
          "নতুন পাসওয়ার্ড বর্তমান পাসওয়ার্ডের চেয়ে আলাদা হতে হবে।"
        )
      );
      return;
    }

    const emailToVerify = (accountMeta.email || profile.auth_email || "").trim().toLowerCase();
    if (!emailToVerify) {
      setPassErr(t(lang, "Unable to identify your account email.", "অ্যাকাউন্টের ইমেইল পাওয়া যায়নি।"));
      return;
    }

    setPassBusy(true);
    try {
      const supabase = createClient();
      // 1. Re-authenticate current password before allowing password change
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: emailToVerify,
        password: currentPassword,
      });
      if (verifyError) {
        throw new Error(
          t(
            lang,
            "Current password is incorrect.",
            "বর্তমান পাসওয়ার্ড সঠিক নয়।"
          )
        );
      }

      // 2. Apply new password via official Supabase Auth updateUser
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) throw updateError;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const msg = t(
        lang,
        "Your password has been updated securely. If you suspect unauthorized access, use Sign Out From All Devices below.",
        "আপনার পাসওয়ার্ড নিরাপদে আপডেট হয়েছে। প্রয়োজন হলে নিচের বাটন থেকে সকল ডিভাইস থেকে লগ আউট করুন।"
      );
      setPassMsg(msg);
      notify("success", t(lang, "Password changed successfully", "পাসওয়ার্ড পরিবর্তন হয়েছে"));
    } catch (err) {
      setPassErr(
        err instanceof Error
          ? err.message
          : t(lang, "Could not change password.", "পাসওয়ার্ড পরিবর্তন করা যায়নি।")
      );
    } finally {
      setPassBusy(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    setLogoutBusy(true);
    try {
      if (supabaseReady) {
        const supabase = createClient();
        const { error } = await supabase.auth.signOut({ scope: "global" });
        if (error) throw error;
      }
      setLogoutAllOpen(false);
      notify(
        "success",
        t(lang, "Signed out from all devices.", "সকল ডিভাইস থেকে লগ আউট হয়েছে।")
      );
      router.replace("/login");
      router.refresh();
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : t(lang, "Failed to sign out all sessions.", "লগ আউট ব্যর্থ হয়েছে।")
      );
    } finally {
      setLogoutBusy(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
          {t(lang, "Account Settings & Security", "অ্যাকাউন্ট সেটিংস ও নিরাপত্তা")}
        </h1>
        <p className="text-xs sm:text-sm text-[#536058] mt-0.5">
          {t(
            lang,
            "Manage your login email, password, and active device sessions.",
            "আপনার লগইন ইমেইল, পাসওয়ার্ড ও সক্রিয় ডিভাইস সেশন পরিচালনা করুন।"
          )}
        </p>
      </div>

      {mode === "preview" && (
        <div className="rounded-xl border border-[#f0d8a8] bg-[#fdf3e3] px-4 py-3 text-xs text-[#7c4905] flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {t(
              lang,
              "Preview mode: Email verification, password updates, and global sign-out require live Supabase Authentication env vars.",
              "প্রিভিউ মোড: ইমেইল যাচাই, পাসওয়ার্ড পরিবর্তন ও সকল ডিভাইস থেকে লগ আউটের জন্য লাইভ Supabase সংযুক্ত করুন।"
            )}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-[#e3e6de] bg-white p-1 gap-1">
        <button
          type="button"
          id="account-tab-profile"
          onClick={() => setTab("profile")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[42px] cursor-pointer ${
            tab === "profile" ? "bg-[var(--brand)] text-white" : "text-[#536058]"
          }`}
        >
          <User className="w-4 h-4" />
          <span>{t(lang, "Account & Email", "অ্যাকাউন্ট ও ইমেইল")}</span>
        </button>
        <button
          type="button"
          id="account-tab-security"
          onClick={() => setTab("security")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[42px] cursor-pointer ${
            tab === "security" ? "bg-[var(--brand)] text-white" : "text-[#536058]"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{t(lang, "Security", "নিরাপত্তা")}</span>
        </button>
      </div>

      {/* TAB 1: ACCOUNT INFO & CHANGE EMAIL */}
      {tab === "profile" && (
        <div className="space-y-4">
          <div className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#17201c]">
                {t(lang, "Account Information", "অ্যাকাউন্টের তথ্য")}
              </h2>
              <Badge tone={accountMeta.emailConfirmed ? "success" : "warning"}>
                {accountMeta.emailConfirmed
                  ? t(lang, "Verified Email", "যাচাইকৃত ইমেইল")
                  : t(lang, "Pending Verification", "যাচাই অপেক্ষমাণ")}
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">{t(lang, "Business Name", "দোকানের নাম")}</div>
                <div className="font-bold text-sm text-[#17201c] mt-0.5">
                  {profile.business_name || "—"}
                </div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">{t(lang, "Registered Login Email", "লগইন ইমেইল")}</div>
                <div className="font-bold text-sm text-[#17201c] mt-0.5 break-all">
                  {accountMeta.email || profile.auth_email || "—"}
                </div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">{t(lang, "Account Created", "অ্যাকাউন্ট তৈরি")}</div>
                <div className="font-semibold text-[#17201c] mt-0.5 tabular-nums">
                  {formatDateTime(accountMeta.createdAt)}
                </div>
              </div>
              <div className="rounded-xl bg-[#f6f7f4] p-3">
                <div className="text-[#76827a]">{t(lang, "Last Sign-In", "সর্বশেষ লগইন")}</div>
                <div className="font-semibold text-[#17201c] mt-0.5 tabular-nums">
                  {formatDateTime(accountMeta.lastSignIn)}
                </div>
              </div>
            </div>

            {accountMeta.pendingEmail && (
              <div className="rounded-xl border border-[#f0d8a8] bg-[#fdf3e3] px-3.5 py-2.5 text-xs text-[#7c4905] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {t(
                    lang,
                    `Pending email change to ${accountMeta.pendingEmail}. Confirm via the verification link sent to that inbox.`,
                    `${accountMeta.pendingEmail} ঠিকানায় ইমেইল পরিবর্তন অপেক্ষমাণ। ইনবক্সে পাঠানো লিংকে ক্লিক করে নিশ্চিত করুন।`
                  )}
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleChangeEmail} className="surface-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#17201c]">
                {t(lang, "Change Registered Email Address", "নিবন্ধিত ইমেইল পরিবর্তন")}
              </h2>
              <p className="text-xs text-[#536058] mt-0.5 leading-relaxed">
                {t(
                  lang,
                  "Supabase sends a confirmation link to your new email and notifies your current email address. Your login email updates only after verification.",
                  "নতুন ইমেইলে নিশ্চিতকরণ লিংক এবং বর্তমান ইমেইলে নোটিফিকেশন পাঠানো হবে। যাচাইয়ের পর ইমেইল আপডেট হবে।"
                )}
              </p>
            </div>

            {emailErr && (
              <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-3.5 py-2.5 text-xs text-[#b42318]">
                {emailErr}
              </div>
            )}
            {emailMsg && (
              <div className="rounded-xl border border-[#b7dfd0] bg-[#e9f4ef] px-3.5 py-2.5 text-xs text-[#0c5540] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{emailMsg}</span>
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="acct-new-email">
                {t(lang, "New Email Address", "নতুন ইমেইল ঠিকানা")} *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="acct-new-email"
                  type="email"
                  className="field-input !pl-9"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="new-email@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={emailBusy}
                className="btn-primary min-h-[44px]"
              >
                {emailBusy
                  ? t(lang, "Sending...", "পাঠানো হচ্ছে...")
                  : t(lang, "Send Verification Link", "যাচাই লিংক পাঠান")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: SECURITY (CHANGE PASSWORD & SESSIONS) */}
      {tab === "security" && (
        <div className="space-y-4">
          <form onSubmit={handleChangePassword} className="surface-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#17201c]">
                  {t(lang, "Change Password", "পাসওয়ার্ড পরিবর্তন")}
                </h2>
                <p className="text-xs text-[#536058] mt-0.5">
                  {t(
                    lang,
                    "Verify your current password before choosing a new password.",
                    "নতুন পাসওয়ার্ড দেওয়ার আগে বর্তমান পাসওয়ার্ড যাচাই করুন।"
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="btn-secondary !min-h-[38px] !px-2.5 !text-xs"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPasswords ? t(lang, "Hide", "লুকান") : t(lang, "Show", "দেখুন")}</span>
              </button>
            </div>

            {passErr && (
              <div className="rounded-xl border border-[#f5c2bd] bg-[#fdecea] px-3.5 py-2.5 text-xs text-[#b42318]">
                {passErr}
              </div>
            )}
            {passMsg && (
              <div className="rounded-xl border border-[#b7dfd0] bg-[#e9f4ef] px-3.5 py-2.5 text-xs text-[#0c5540] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{passMsg}</span>
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="acct-cur-pass">
                {t(lang, "Current Password", "বর্তমান পাসওয়ার্ড")} *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#76827a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="acct-cur-pass"
                  type={showPasswords ? "text" : "password"}
                  className="field-input !pl-9"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="field-label" htmlFor="acct-new-pass">
                  {t(lang, "New Password", "নতুন পাসওয়ার্ড")} *
                </label>
                <input
                  id="acct-new-pass"
                  type={showPasswords ? "text" : "password"}
                  className="field-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="acct-confirm-pass">
                  {t(lang, "Confirm New Password", "নতুন পাসওয়ার্ড নিশ্চিত করুন")} *
                </label>
                <input
                  id="acct-confirm-pass"
                  type={showPasswords ? "text" : "password"}
                  className="field-input"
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
                  [passChecks.minLength, t(lang, "8+ characters", "৮+ অক্ষর")],
                  [passChecks.hasUpper, t(lang, "Uppercase letter", "বড় হাতের অক্ষর")],
                  [passChecks.hasLower, t(lang, "Lowercase letter", "ছোট হাতের অক্ষর")],
                  [passChecks.hasNumber, t(lang, "At least 1 number", "অন্তত ১টি সংখ্যা")],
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

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passBusy}
                className="btn-primary min-h-[44px]"
              >
                {passBusy
                  ? t(lang, "Updating...", "আপডেট হচ্ছে...")
                  : t(lang, "Update Password", "পাসওয়ার্ড আপডেট করুন")}
              </button>
            </div>
          </form>

          {/* Session Management */}
          <div className="surface-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#17201c]">
              {t(lang, "Session Management", "সেশন ব্যবস্থাপনা")}
            </h2>
            <p className="text-xs text-[#536058] leading-relaxed">
              {t(
                lang,
                "Passwords are never stored or displayed in plaintext. Use global sign-out if you lost a device or logged in on a shared computer.",
                "পাসওয়ার্ড কখনোই সাধারণ টেক্সটে সংরক্ষণ বা দেখানো হয় না। অন্য কম্পিউটার বা হারানো ডিভাইস থেকে নিরাপদ থাকতে সকল ডিভাইস থেকে লগ আউট করুন।"
              )}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void signOut()}
                className="btn-secondary min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                <span>{t(lang, "Sign Out This Device", "এই ডিভাইস থেকে লগ আউট")}</span>
              </button>
              <button
                type="button"
                onClick={() => setLogoutAllOpen(true)}
                className="btn-danger min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                <span>{t(lang, "Sign Out From All Devices", "সকল ডিভাইস থেকে লগ আউট")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={() => void handleLogoutAllDevices()}
        title={t(lang, "Sign Out From All Devices?", "সকল ডিভাইস থেকে লগ আউট করবেন?")}
        description={t(
          lang,
          "This revokes your active sessions on every phone, tablet, and computer. You will need to sign in again.",
          "এটি আপনার সকল ফোন ও কম্পিউটারের সক্রিয় সেশন বন্ধ করে দেবে। পুনরায় লগইন করতে হবে।"
        )}
        confirmLabel={t(lang, "Sign Out All", "সকল সেশন বন্ধ করুন")}
        cancelLabel={t(lang, "Cancel", "বাতিল")}
        busy={logoutBusy}
      />
    </div>
  );
}
