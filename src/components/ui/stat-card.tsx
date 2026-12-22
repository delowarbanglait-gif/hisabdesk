import React from "react";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  tone?: "default" | "brand" | "danger" | "warning";
}) {
  const iconTone =
    tone === "brand"
      ? "bg-[#e9f4ef] text-[#0f6a4f]"
      : tone === "danger"
        ? "bg-[#fdecea] text-[#b42318]"
        : tone === "warning"
          ? "bg-[#fdf3e3] text-[#9a5b06]"
          : "bg-[#eff1ec] text-[#536058]";

  const valueTone =
    tone === "brand"
      ? "text-[#0c5540]"
      : tone === "danger"
        ? "text-[#b42318]"
        : "text-[#17201c]";

  return (
    <div className="surface-card p-4 sm:p-5 flex flex-col justify-between gap-2.5 transition-colors hover:border-[#cdd3c7]">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-[#536058] leading-snug">
          {label}
        </span>
        <span
          className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${iconTone}`}
        >
          {icon}
        </span>
      </div>
      <div>
        <div
          className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums leading-tight ${valueTone}`}
        >
          {value}
        </div>
        {hint && (
          <p className="text-[11px] sm:text-xs text-[#76827a] mt-1 leading-snug">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
