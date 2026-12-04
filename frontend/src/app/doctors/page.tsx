"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search, Stethoscope } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { healthcareApi } from "@/services/healthcareApi";
import { ApiClientError } from "@/services/apiClient";

export default function DoctorsPage() {
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  const doctorsQuery = useQuery({
    queryKey: ["public", "doctors", departmentId, search],
    queryFn: async () => {
      const res = await healthcareApi.listDoctors({
        status: "ACTIVE",
        department_id: departmentId || undefined,
        search: search.trim() || undefined,
        page: 1,
        page_size: 100,
      });
      return res.data;
    },
  });

  const deptsQuery = useQuery({
    queryKey: ["public", "departments"],
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ACTIVE", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const doctors = useMemo(() => doctorsQuery.data ?? [], [doctorsQuery.data]);

  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
              Medical Team
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
              Find a Specialist
            </h1>
            <p className="text-sm sm:text-base text-[#334155]">
              Filter active physicians by department or specialization and schedule an outpatient
              consultation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor name or specialization..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
              />
            </div>

            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              aria-label="Filter by department"
              className="px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm text-[#0F1F2E]"
            >
              <option value="">All Departments</option>
              {(deptsQuery.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {doctorsQuery.isLoading ? (
            <SkeletonRows count={4} />
          ) : doctorsQuery.isError ? (
            <ErrorState
              message={
                doctorsQuery.error instanceof ApiClientError
                  ? doctorsQuery.error.message
                  : "Unable to load doctors directory."
              }
              onRetry={() => void doctorsQuery.refetch()}
            />
          ) : doctors.length === 0 ? (
            <EmptyState
              title="No active doctors found"
              description="No specialists match your filters, or physicians have not yet been added by administration."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {doctors.map((doc) => (
                <article
                  key={doc.id}
                  className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#1B56DB]/50 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#F0FDFA] text-[#0D9488] border border-[#E2E8F0] overflow-hidden flex items-center justify-center shrink-0">
                        {doc.image ? (
                          <img
                            src={doc.image}
                            alt={doc.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Stethoscope className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold text-[#0F1F2E] truncate">{doc.name}</h2>
                        <p className="text-xs font-semibold text-[#1B56DB]">{doc.specialization}</p>
                        <p className="text-xs text-[#64748B]">
                          {doc.department_name || doc.department_id}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[#334155]">
                      {doc.qualification} &bull; {doc.experience}
                    </p>
                    {doc.biography && (
                      <p className="text-xs text-[#64748B] line-clamp-2">{doc.biography}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                    <Link
                      href={`/doctors/${doc.slug || doc.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56DB] hover:underline"
                    >
                      <span>Profile & Slots</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href={`/appointments/book?doctor=${doc.slug || doc.id}`}
                      className="px-3 py-1.5 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold hover:bg-[#1646B5]"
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
