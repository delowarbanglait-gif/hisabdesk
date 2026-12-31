import React from "react";
import Link from "next/link";
import { Phone, MessageCircle, Globe } from "lucide-react";

export function DeveloperFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={`no-print ${
        compact
          ? "pt-4 text-center"
          : "border-t border-[#e3e6de] bg-white/70 px-3.5 sm:px-6 py-4 pb-24 md:pb-4"
      }`}
    >
      <div
        className={`flex flex-col ${
          compact
            ? "items-center gap-2"
            : "sm:flex-row sm:items-center sm:justify-between gap-2.5 max-w-7xl mx-auto"
        } text-xs text-[#536058]`}
      >
        <p className="font-medium leading-snug">
          Designed &amp; Developed by{" "}
          <a
            href="https://banglait.bd"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#0f6a4f] hover:underline"
          >
            Bangla IT
          </a>
        </p>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1.5">
          <a
            href="tel:+8801711061202"
            id={compact ? "footer-login-phone" : "footer-phone"}
            className="inline-flex items-center gap-1.5 hover:text-[#0f6a4f] transition-colors font-medium tabular-nums"
          >
            <Phone className="w-3.5 h-3.5 text-[#0f6a4f] shrink-0" />
            <span>01711061202</span>
          </a>

          <a
            href="https://wa.me/8801711061202"
            target="_blank"
            rel="noopener noreferrer"
            id={compact ? "footer-login-whatsapp" : "footer-whatsapp"}
            className="inline-flex items-center gap-1.5 hover:text-[#15803d] transition-colors font-medium"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#16a34a] shrink-0" />
            <span>WhatsApp</span>
          </a>

          <a
            href="https://banglait.bd"
            target="_blank"
            rel="noopener noreferrer"
            id={compact ? "footer-login-website" : "footer-website"}
            className="inline-flex items-center gap-1.5 hover:text-[#0f6a4f] transition-colors font-medium"
          >
            <Globe className="w-3.5 h-3.5 text-[#0f6a4f] shrink-0" />
            <span>banglait.bd</span>
          </a>

          {!compact && (
            <Link
              href="/privacy"
              className="inline-flex items-center hover:text-[#0f6a4f] transition-colors font-medium"
            >
              Privacy
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
