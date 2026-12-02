"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import PatientPortalShell from "@/components/layout/PatientPortalShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment } from "@/types/api";

const FILTER_OPTIONS = ["", "PENDING", "APPROVED", "RESCHEDULED", "COMPLETED", "CANCELLED", "REJECTED"];

export default function PatientAppointmentsPage() {
  const { getFreshToken } = useAuthSession();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["patient", "appointments", statusFilter, page],
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      return healthcareApi.listMyAppointments(token, {
        status: statusFilter || undefined,
        page,
        page_size: 15,
      });
    },
  });

  const columns: ColumnDef<Appointment>[] = [
    {
      key: "reference",
      header: "Reference",
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-[#0F1F2E]">
          {a.appointment_reference}
        </span>
      ),
    },
    {
      key: "doctor",
      header: "Specialist & Department",
      render: (a) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{a.doctor_name || a.doctor_id}</p>
          <p className="text-xs text-[#64748B]">{a.department_name || a.department_id}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Scheduled Time",
      render: (a) => (
        <span className="font-mono text-xs text-[#334155]">
          {a.date} &bull; {a.start_time}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "detail",
      header: "Actions",
      render: (a) => (
        <Link
          href={`/patient/appointments/${a.id}`}
          className="text-xs font-semibold text-[#1B56DB] hover:underline"
        >
          Manage &rarr;
        </Link>
      ),
    },
  ];

  return (
    <PatientPortalShell
      title="My Appointments"
      subtitle="Track consultation status, view visit history, or reschedule upcoming bookings."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((st) => (
            <button
              key={st || "ALL"}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                statusFilter === st
                  ? "bg-[#1B56DB] text-white"
                  : "bg-white border border-[#E2E8F0] text-[#64748B]"
              }`}
            >
              {st ? st.replace(/_/g, " ") : "All Visits"}
            </button>
          ))}
        </div>

        <Link
          href="/appointments/book"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold hover:bg-[#1646B5]"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>Book Appointment</span>
        </Link>
      </div>

      {query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError
              ? query.error.message
              : "Failed to load your appointments."
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataTable
          rows={query.data?.data ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={query.isLoading}
          meta={query.data?.meta}
          onPageChange={setPage}
          emptyTitle="No appointments found"
          emptyDescription="Book an appointment to see your scheduled specialist consultations here."
        />
      )}
    </PatientPortalShell>
  );
}
