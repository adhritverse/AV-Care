"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { healthcareApi } from "@/services/healthcareApi";
import { ApiClientError } from "@/services/apiClient";

export default function DepartmentsPage() {
  const [search, setSearch] = useState("");

  const deptsQuery = useQuery({
    queryKey: ["public", "departments"],
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ACTIVE", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (deptsQuery.data ?? []).filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        (d.highlights ?? []).some((h) => h.toLowerCase().includes(q))
    );
  }, [deptsQuery.data, search]);

  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
              Clinical Directory
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
              Medical Departments
            </h1>
            <p className="text-sm sm:text-base text-[#334155]">
              Explore specialized hospital divisions, diagnostic capabilities, and attending
              physicians.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search departments or treatments..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
            />
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {deptsQuery.isLoading ? (
            <SkeletonRows count={4} />
          ) : deptsQuery.isError ? (
            <ErrorState
              message={
                deptsQuery.error instanceof ApiClientError
                  ? deptsQuery.error.message
                  : "Unable to load medical departments."
              }
              onRetry={() => void deptsQuery.refetch()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No active departments available"
              description="Active clinical departments will appear here once published by hospital administration."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filtered.map((dept) => (
                <article
                  key={dept.id}
                  className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#1B56DB]/50 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xl font-bold text-[#0F1F2E]">{dept.name}</h2>
                      <span className="text-xs font-mono text-[#0D9488] bg-[#F0FDFA] px-2.5 py-0.5 rounded-full">
                        {dept.doctor_count ?? 0} doctors
                      </span>
                    </div>
                    <p className="text-sm text-[#334155] leading-relaxed">{dept.description}</p>
                    {dept.equipment && (
                      <p className="text-xs text-[#64748B]">Equipment: {dept.equipment}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                    <Link
                      href={`/departments/${dept.slug || dept.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B56DB] hover:underline"
                    >
                      <span>View Department</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/appointments/book?department=${dept.slug || dept.id}`}
                      className="text-xs font-semibold text-[#0F1F2E] hover:text-[#1B56DB]"
                    >
                      Book Visit
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicPageLayout>
  );
}
