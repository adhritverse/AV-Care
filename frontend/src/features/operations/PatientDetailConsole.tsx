"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function PatientDetailConsole({
  patientId,
  backHref,
}: {
  patientId: string;
  backHref: string;
}) {
  const { profile, executeAuthenticated } = useAuthSession();

  const detailQuery = useQuery({
    queryKey: ["patient", "detail", profile?.id, patientId],
    enabled: Boolean(profile?.id && patientId),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const [patientRes, apptsRes, recordsRes] = await Promise.all([
          healthcareApi.getPatient(token, patientId),
          healthcareApi.getPatientAppointments(token, patientId, { page: 1, page_size: 20 }),
          healthcareApi.listPatientMedicalRecords(token, patientId, { page: 1, page_size: 20 }),
        ]);
        return {
          patient: patientRes.data,
          appointments: apptsRes.data,
          records: recordsRes.data,
        };
      }),
  });

  if (detailQuery.isLoading) {
    return <SkeletonRows count={5} />;
  }

  if (detailQuery.isError) {
    return (
      <div className="space-y-4">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B56DB]">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Patients</span>
        </Link>
        <ErrorState
          message={
            detailQuery.error instanceof ApiClientError
              ? detailQuery.error.message
              : "Could not load patient record."
          }
          statusCode={
            detailQuery.error instanceof ApiClientError ? detailQuery.error.status : undefined
          }
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const data = detailQuery.data;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B56DB]">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Patients</span>
      </Link>

      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-[#64748B]">Patient Name</p>
          <p className="font-bold text-[#0F1F2E] mt-0.5">{data.patient.name || "—"}</p>
          <p className="text-xs text-[#64748B] mt-0.5">{data.patient.email || "—"}</p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Phone & Emergency</p>
          <p className="text-sm text-[#0F1F2E] mt-0.5">{data.patient.phone || "Not recorded"}</p>
          <p className="text-xs text-[#64748B] mt-0.5">
            Emergency: {data.patient.emergency_contact || "Not specified"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Demographics</p>
          <p className="text-sm text-[#0F1F2E] mt-0.5">
            {data.patient.gender || "Unspecified"} &bull; {data.patient.blood_group || "Blood group N/A"}
          </p>
          <p className="text-xs text-[#64748B] mt-0.5">
            DOB: {data.patient.date_of_birth || "Not specified"}
          </p>
        </div>
      </div>

      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F1F2E]">Appointment History</h2>
        {data.appointments.length === 0 ? (
          <p className="text-sm text-[#64748B]">No appointments recorded for this patient.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {data.appointments.map((appt) => (
              <div key={appt.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F1F2E]">
                    {appt.doctor_name || appt.doctor_id} &bull; {appt.department_name || appt.department_id}
                  </p>
                  <p className="text-xs text-[#64748B] font-mono">
                    {appt.appointment_reference} &bull; {appt.date} {appt.start_time}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F1F2E]">Medical Records</h2>
        {data.records.length === 0 ? (
          <p className="text-sm text-[#64748B]">No medical records documented yet.</p>
        ) : (
          <div className="space-y-3">
            {data.records.map((rec) => (
              <div key={rec.id} className="p-4 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>{rec.doctor_name || rec.doctor_id}</span>
                  <span>{rec.created_at ? new Date(rec.created_at).toLocaleDateString() : ""}</span>
                </div>
                {rec.policy_notice ? (
                  <p className="text-xs text-amber-700 font-medium">{rec.policy_notice}</p>
                ) : (
                  <>
                    <p className="text-sm font-bold text-[#0F1F2E]">
                      {rec.diagnosis || "Clinical consultation"}
                    </p>
                    {rec.notes && <p className="text-xs text-[#334155]">{rec.notes}</p>}
                    {rec.prescription && (
                      <p className="text-xs font-mono text-[#0D9488]">Rx: {rec.prescription}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
