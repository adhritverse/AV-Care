"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import PatientPortalShell from "@/components/layout/PatientPortalShell";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function PatientMedicalRecordsPage() {
  const { profile, executeAuthenticated } = useAuthSession();

  const query = useQuery({
    queryKey: ["patient", "medical-records", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listMyMedicalRecords(token, { page: 1, page_size: 30 });
        return res.data;
      }),
  });

  return (
    <PatientPortalShell
      title="Medical Records & Prescriptions"
      subtitle="Verified clinical summaries, diagnoses, and prescriptions issued by your AV Care physicians."
    >
      {query.isLoading ? (
        <SkeletonRows count={4} />
      ) : query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError
              ? query.error.message
              : "Could not load your medical records."
          }
          onRetry={() => void query.refetch()}
        />
      ) : (query.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="No medical records available yet"
          description="After a doctor documents notes or prescriptions from a consultation, your records will appear here."
        />
      ) : (
        <div className="space-y-4">
          {query.data?.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>Attending Physician: {rec.doctor_name || rec.doctor_id}</span>
                <span>{rec.created_at ? new Date(rec.created_at).toLocaleDateString() : ""}</span>
              </div>
              <h2 className="text-base font-bold text-[#0F1F2E]">
                {rec.diagnosis || "Consultation Summary"}
              </h2>
              {rec.notes && <p className="text-sm text-[#334155] leading-relaxed">{rec.notes}</p>}
              {rec.prescription && (
                <div className="p-3 rounded-xl bg-[#F0FDFA] border border-teal-200 text-xs font-mono text-[#0D9488]">
                  Prescription: {rec.prescription}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PatientPortalShell>
  );
}
