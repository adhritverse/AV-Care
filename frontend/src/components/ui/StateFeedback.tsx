import React from "react";
import { AlertCircle, Inbox, Lock, RefreshCw } from "lucide-react";

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 w-full rounded-xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between animate-pulse"
        >
          <div className="flex items-center gap-3 w-2/3">
            <div className="h-8 w-8 rounded-lg bg-slate-200" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-1/3 rounded bg-slate-200" />
              <div className="h-2.5 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
          <div className="h-6 w-20 rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center flex flex-col items-center justify-center shadow-xs">
      <div className="w-12 h-12 rounded-2xl bg-cobalt-tint border border-cobalt/15 flex items-center justify-center text-cobalt mb-3.5">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="text-sm text-slate-body mt-1.5 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  statusCode,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  statusCode?: number;
}) {
  const isForbidden = statusCode === 401 || statusCode === 403;
  return (
    <div className="bg-white border border-red-200 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-red-50 text-[#DC2626] shrink-0">
          {isForbidden ? <Lock className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[#0A192F] flex items-center gap-2">
            <span>{isForbidden ? "Access restricted" : title}</span>
            {statusCode && statusCode >= 500 && (
              <span className="px-1.5 py-0.5 rounded bg-red-100 text-[#B91C1C] font-mono text-[10px]">
                HTTP {statusCode}
              </span>
            )}
          </h3>
          <p className="text-sm text-[#64748B] mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && !isForbidden && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F6FAFD] text-sm font-medium text-[#0A192F] transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
