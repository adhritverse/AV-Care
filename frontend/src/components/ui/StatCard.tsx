import React from "react";
import type { LucideIcon } from "lucide-react";

export function StatCard({
  label,
  value,
  supporting,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string | number;
  supporting?: string;
  icon: LucideIcon;
  tone?: "primary" | "sky" | "teal" | "warning" | "danger" | "neutral";
}) {
  const iconStyles: Record<string, string> = {
    primary: "bg-blue-50 text-[#2563EB]",
    sky: "bg-sky-50 text-[#0EA5E9]",
    teal: "bg-teal-50 text-[#14B8A6]",
    warning: "bg-amber-50 text-[#D97706]",
    danger: "bg-red-50 text-[#DC2626]",
    neutral: "bg-slate-100 text-[#1E293B]",
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#64748B] truncate">{label}</p>
        <p className="text-2xl font-bold text-[#0A192F] mt-1 tracking-tight tabular-nums">
          {value}
        </p>
        {supporting && (
          <p className="text-xs text-[#64748B] mt-1 truncate">{supporting}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-xl shrink-0 ${iconStyles[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
