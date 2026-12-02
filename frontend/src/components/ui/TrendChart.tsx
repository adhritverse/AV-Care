"use client";

import React from "react";

export interface TrendPoint {
  date: string;
  total: number;
  completed?: number;
  cancelled?: number;
}

export function TrendChart({
  data,
  title = "Appointment Activity",
}: {
  data: TrendPoint[];
  title?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-[#64748B]">
        No trend data recorded yet.
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="w-full" role="region" aria-label={title}>
      <div className="flex items-end justify-between gap-1.5 h-44 pt-4">
        {data.map((point) => {
          const pct = Math.max(4, Math.round((point.total / maxVal) * 100));
          const shortDate = point.date.slice(5);
          return (
            <div
              key={point.date}
              className="flex-1 flex flex-col items-center justify-end h-full group"
              title={`${point.date}: ${point.total} appointments`}
            >
              <span className="text-[10px] font-medium text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity mb-1 tabular-nums">
                {point.total}
              </span>
              <div className="w-full max-w-[26px] bg-[#F6FAFD] rounded-t-md h-32 flex items-end overflow-hidden border border-[#E2E8F0]">
                <div
                  className="w-full bg-[#2563EB] group-hover:bg-[#0EA5E9] transition-all rounded-t-sm"
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="text-[10px] text-[#64748B] mt-1.5 truncate w-full text-center">
                {shortDate}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
