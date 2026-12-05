"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PaginationMeta } from "@/types/api";
import { EmptyState, SkeletonRows } from "@/components/ui/StateFeedback";

export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  mobileHide?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or check back later.",
  meta,
  onPageChange,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  meta?: PaginationMeta | null;
  onPageChange?: (page: number) => void;
}) {
  if (loading) {
    return <SkeletonRows count={5} />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F6FAFD]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="py-3 px-4 text-xs font-semibold text-[#64748B] uppercase tracking-wider whitespace-nowrap"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="hover:bg-[#F6FAFD]/70 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className="py-3.5 px-4 text-sm text-[#1E293B] align-middle"
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="md:hidden divide-y divide-[#E2E8F0]">
        {rows.map((row) => (
          <div key={rowKey(row)} className="p-4 space-y-2.5">
            {columns
              .filter((c) => !c.mobileHide)
              .map((col) => (
                <div
                  key={col.key}
                  className="flex items-start justify-between gap-3 text-sm"
                >
                  <span className="text-xs font-medium text-[#64748B] shrink-0">
                    {col.header}
                  </span>
                  <div className="text-right text-[#0A192F] min-w-0 break-words">{col.render(row)}</div>
                </div>
              ))}
          </div>
        ))}
      </div>

      {/* Pagination Footer */}
      {meta && meta.total_pages > 1 && onPageChange && (
        <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F6FAFD] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            Page {meta.page} of {meta.total_pages} ({meta.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!meta.has_prev}
              onClick={() => onPageChange(meta.page - 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white disabled:opacity-40 hover:bg-slate-50 text-[#0A192F] cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!meta.has_next}
              onClick={() => onPageChange(meta.page + 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white disabled:opacity-40 hover:bg-slate-50 text-[#0A192F] cursor-pointer disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
