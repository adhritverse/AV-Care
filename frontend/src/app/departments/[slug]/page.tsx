"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Stethoscope } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { healthcareApi } from "@/services/healthcareApi";
import { ApiClientError } from "@/services/apiClient";

export default function DepartmentDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";

  const deptQuery = useQuery({
    queryKey: ["public", "department", slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const [deptRes, docsRes] = await Promise.all([
        healthcareApi.getDepartment(slug),
        healthcareApi.getDepartmentDoctors(slug, { page: 1, page_size: 50 }),
      ]);
      return {
        department: deptRes.data,
        doctors: docsRes.data,
      };
    },
  });

  const dept = deptQuery.data?.department;
  const relatedDoctors = deptQuery.data?.doctors ?? [];

  return (
    <PublicPageLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <Link
          href="/departments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1B56DB]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Departments</span>
        </Link>

        {deptQuery.isLoading ? (
          <SkeletonRows count={4} />
        ) : deptQuery.isError || !dept ? (
          <ErrorState
            message={
              deptQuery.error instanceof ApiClientError
                ? deptQuery.error.message
                : "Department not found."
            }
            onRetry={() => void deptQuery.refetch()}
          />
        ) : (
          <>
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-5">
              <span className="inline-block text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
                Clinical Department
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
                {dept.name}
              </h1>
              <p className="text-base text-[#334155] leading-relaxed">
                {dept.long_description || dept.description}
              </p>

              {dept.equipment && (
                <div className="p-4 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] text-sm text-[#334155]">
                  <strong className="text-[#0F1F2E] block text-xs uppercase tracking-wider mb-1">
                    Diagnostic Equipment
                  </strong>
                  <span>{dept.equipment}</span>
                </div>
              )}

              {dept.highlights && dept.highlights.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {dept.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2 text-sm text-[#0F1F2E]">
                      <Check className="w-4 h-4 text-[#0D9488]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-2">
                <Link
                  href={`/appointments/book?department=${dept.slug || dept.id}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold"
                >
                  <span>Book Consultation in {dept.name}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <section className="space-y-4">
              <h2 className="text-xl font-bold text-[#0F1F2E]">
                Attending Specialists ({relatedDoctors.length})
              </h2>
              {relatedDoctors.length === 0 ? (
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 text-sm text-[#64748B]">
                  No active specialists are currently assigned to this department.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {relatedDoctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
                          <Stethoscope className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F1F2E] truncate">{doc.name}</p>
                          <p className="text-xs text-[#1B56DB]">{doc.specialization}</p>
                        </div>
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {doc.qualification} &bull; {doc.experience}
                      </p>
                      <Link
                        href={`/doctors/${doc.slug || doc.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56DB] hover:underline"
                      >
                        <span>View Availability</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PublicPageLayout>
  );
}
