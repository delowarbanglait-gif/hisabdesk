"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Lock, Eye, Database, Languages } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { DeveloperFooter } from "@/components/layout/developer-footer";
import { t } from "@/lib/i18n";

export default function PrivacyPage() {
  const { lang, toggleLang } = useApp();

  return (
    <div className="min-h-screen bg-[#f6f7f4] text-[#17201c] flex flex-col">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#e3e6de] pt-safe">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#536058] hover:text-[#17201c] min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t(lang, "Back", "ফিরে যান")}</span>
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className="btn-secondary !py-1.5 !px-3 !min-h-[40px] !text-xs"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === "en" ? "বাংলা" : "EN"}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-10 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17201c]">
              {t(lang, "Privacy Policy", "গোপনীয়তা নীতি")}
            </h1>
            <p className="text-xs sm:text-sm text-[#536058]">
              HisabDesk · {t(lang, "Your business data is safe and protected", "আপনার ব্যবসার তথ্য নিরাপদে সুরক্ষিত")}
            </p>
          </div>
        </div>

        <div className="surface-card p-5 sm:p-6 space-y-5 text-sm text-[#536058] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-bold text-[#17201c] flex items-center gap-2">
              <Database className="w-4 h-4 text-[var(--brand)] shrink-0" />
              {t(lang, "1. What Data We Store", "১. আমরা কী তথ্য সংরক্ষণ করি")}
            </h2>
            <p>
              {t(
                lang,
                "HisabDesk stores your account email, shop details (logo, name, address, phone, email, footer note), products, sales invoices, expenses, and customer orders so you can run your business and share receipts.",
                "আপনার ব্যবসা পরিচালনা ও ইনভয়েস শেয়ারের জন্য হিসাবডেস্ক আপনার অ্যাকাউন্ট ইমেইল, দোকানের তথ্য (লোগো, নাম, ঠিকানা, ফোন, ইমেইল, ফুটার নোট), পণ্য, বিক্রয় ইনভয়েস, খরচ এবং অর্ডারের তথ্য সংরক্ষণ করে।"
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#17201c] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--brand)] shrink-0" />
              {t(lang, "2. Strict Account Separation", "২. প্রতিটি অ্যাকাউন্টের তথ্য আলাদা")}
            </h2>
            <p>
              {t(
                lang,
                "Every shop account is isolated. Standard users can only view, create, update, and delete their own business records. No other shop owner can see your sales, products, customers, or expenses.",
                "প্রতিটি দোকানের অ্যাকাউন্ট সম্পূর্ণ আলাদা। সাধারণ ব্যবহারকারী শুধুমাত্র নিজের ব্যবসার তথ্য দেখতে ও পরিচালনা করতে পারেন। অন্য কোনো দোকানদার আপনার বিক্রয়, পণ্য, ক্রেতা বা খরচের হিসাব দেখতে পারবেন না।"
              )}
            </p>
          </section>

          <section className="space-y-1.5 rounded-xl bg-[#f6f7f4] border border-[#e3e6de] p-4">
            <h2 className="font-bold text-[#17201c] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--brand)] shrink-0" />
              {t(
                lang,
                "3. Super Admin Support Access",
                "৩. সাপোর্টের জন্য সুপার অ্যাডমিনের প্রবেশাধিকার"
              )}
            </h2>
            <p>
              {t(
                lang,
                "For customer support, troubleshooting, and account security, the HisabDesk super admin (banglait.web@gmail.com) can view account data and activity logs in read-only mode through the dedicated Super Admin console. We do not sell or share your business data with third parties.",
                "গ্রাহক সহায়তা, সমস্যা সমাধান এবং অ্যাকাউন্টের নিরাপত্তার জন্য হিসাবডেস্কের সুপার অ্যাডমিন (banglait.web@gmail.com) শুধুমাত্র দেখার (read-only) জন্য অ্যাকাউন্টের তথ্য এবং অ্যাক্টিভিটি লগ দেখতে পারেন। আমরা আপনার ব্যবসার তথ্য কোনো তৃতীয় পক্ষের কাছে বিক্রি বা শেয়ার করি না।"
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#17201c]">
              {t(lang, "4. Contact & Support", "৪. যোগাযোগ ও সহায়তা")}
            </h2>
            <p>
              {t(
                lang,
                "If you have any questions about your data or wish to delete your account, please contact Bangla IT using the contact links below.",
                "আপনার তথ্য সম্পর্কে কোনো প্রশ্ন থাকলে অথবা অ্যাকাউন্ট মুছে ফেলতে চাইলে নিচের যোগাযোগ মাধ্যমে বাংলা আইটির সাথে যোগাযোগ করুন।"
              )}
            </p>
          </section>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/login" className="btn-primary">
            {t(lang, "Go to Sign In", "লগইন পেজে যান")}
          </Link>
          <Link href="/" className="btn-secondary">
            {t(lang, "Open Dashboard", "ড্যাশবোর্ডে যান")}
          </Link>
        </div>
      </main>

      <DeveloperFooter />
    </div>
  );
}
