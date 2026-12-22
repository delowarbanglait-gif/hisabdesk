import React from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="w-12 h-12 rounded-2xl bg-[#eff1ec] text-[#536058] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm sm:text-base font-bold text-[#17201c]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#536058] mt-1 max-w-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
