"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import DoctorShell from "@/components/layout/DoctorShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

interface AssignedPatientSummary {
  patient_id: string;
  patient_name: string;
  visits: number;
  last_visit_date: string;
}

export default function DoctorPatientsPage() {
  const { profile, executeAuthenticated } = useAuthSession();

  const query = useQuery({
    queryKey: ["doctor", "assigned-patients", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listDoctorMyAppointments(token, { page: 1, page_size: 100 });
        const map = new Map<string, AssignedPatientSummary>();
        for (const appt of res.data) {
          const existing = map.get(appt.patient_id);
          if (!existing) {
            map.set(appt.patient_id, {
              patient_id: appt.patient_id,
              patient_name: appt.patient_name || appt.patient_id,
              visits: 1,
              last_visit_date: appt.date,
            });
          } else {
            existing.visits += 1;
            if (appt.date > existing.last_visit_date) {
              existing.last_visit_date = appt.date;
            }
          }
        }
        return Array.from(map.values());
      }),
  });

  const columns: ColumnDef<AssignedPatientSummary>[] = [
    {
      key: "name",
      header: "Patient",
      render: (p) => <span className="font-semibold text-[#0F1F2E]">{p.patient_name}</span>,
    },
    {
      key: "visits",
      header: "Consultations",
      render: (p) => <span className="font-mono text-xs">{p.visits}</span>,
    },
    {
      key: "last",
      header: "Latest Visit Date",
      render: (p) => <span className="font-mono text-xs text-[#64748B]">{p.last_visit_date}</span>,
    },
    {
      key: "action",
      header: "Chart",
      render: (p) => (
        <Link
          href={`/doctor/patients/${p.patient_id}`}
          className="text-xs font-semibold text-[#1B56DB] hover:underline"
        >
          Open Patient Chart &rarr;
        </Link>
      ),
    },
  ];

  return (
    <DoctorShell
      title="Assigned Patients"
      subtitle="Patients under your care relationship from scheduled and completed consultations."
    >
      {query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError
              ? query.error.message
              : "Failed to load assigned patients."
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataTable
          rows={query.data ?? []}
          columns={columns}
          rowKey={(r) => r.patient_id}
          loading={query.isLoading}
          emptyTitle="No assigned patients yet"
          emptyDescription="Patients who book consultations with you will appear here."
        />
      )}
    </DoctorShell>
  );
}
