import React from "react";

const BADGE_STYLES: Record<string, string> = {
  PENDING: "bg-[#FFFBEB] text-[#B45309] border-amber-200",
  APPROVED: "bg-[#EFF4FF] text-[#1B56DB] border-blue-200",
  RESCHEDULED: "bg-[#F0FDFA] text-[#0D9488] border-teal-200",
  COMPLETED: "bg-[#F0FDF4] text-[#15803D] border-emerald-200",
  ACTIVE: "bg-[#F0FDF4] text-[#15803D] border-emerald-200",
  CANCELLED: "bg-slate-100 text-[#64748B] border-slate-200",
  INACTIVE: "bg-slate-100 text-[#64748B] border-slate-200",
  ARCHIVED: "bg-slate-100 text-[#64748B] border-slate-200",
  REJECTED: "bg-[#FEF2F2] text-[#B91C1C] border-red-200",
  NO_SHOW: "bg-[#FEF2F2] text-[#B91C1C] border-red-200",
  SUSPENDED: "bg-[#FEF2F2] text-[#B91C1C] border-red-200",
};

const FRIENDLY_LABELS: Record<string, string> = {
  PENDING: "Pending Doctor Confirmation",
  APPROVED: "Confirmed",
  RESCHEDULED: "Rescheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Declined",
  NO_SHOW: "Missed Visit",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  ARCHIVED: "Archived",
  SUSPENDED: "Suspended",
};

export function StatusBadge({
  status,
  patientFriendly = true,
}: {
  status: string;
  patientFriendly?: boolean;
}) {
  const key = (status || "").toUpperCase();
  const style = BADGE_STYLES[key] || "bg-slate-100 text-[#334155] border-slate-200";
  const label = patientFriendly ? FRIENDLY_LABELS[key] || key.replace(/_/g, " ") : key.replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}
