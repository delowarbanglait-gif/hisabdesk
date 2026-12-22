import React from "react";

type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "bg-[#e9f4ef] text-[#0c5540]",
  warning: "bg-[#fdf3e3] text-[#9a5b06]",
  danger: "bg-[#fdecea] text-[#b42318]",
  info: "bg-[#eff6ff] text-[#1d4ed8]",
  neutral: "bg-[#eff1ec] text-[#536058]",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
