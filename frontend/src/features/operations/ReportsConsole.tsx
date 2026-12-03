"use client";

import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment } from "@/types/api";

export default function ReportsConsole() {
  const { profile, executeAuthenticated } = useAuthSession();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const query = useQuery({
    queryKey: ["admin", "reports", profile?.id, startDate, endDate, statusFilter],
    enabled: Boolean(profile?.id),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getReportsOverview(token, {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          status: statusFilter || undefined,
        });
        return {
          appointments: res.data.rows,
          doctors: res.data.doctors,
          departments: res.data.departments,
        };
      }),
  });

  const exportCsv = () => {
    const rows = query.data?.appointments ?? [];
    if (rows.length === 0) return;
    const header = ["Reference", "Patient", "Doctor", "Department", "Date", "Time", "Status"];
    const lines = rows.map((r) => [
      r.appointment_reference,
      r.patient_name || r.patient_id,
      r.doctor_name || r.doctor_id,
      r.department_name || r.department_id,
      r.date,
      r.start_time,
      r.status,
    ]);
    const csv = [header, ...lines]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "av-care-appointments-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<Appointment>[] = [
    {
      key: "ref",
      header: "Reference",
      render: (r) => <span className="font-mono text-xs font-semibold">{r.appointment_reference}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: (r) => <span className="text-sm">{r.patient_name || r.patient_id}</span>,
    },
    {
      key: "doctor",
      header: "Doctor",
      render: (r) => <span className="text-sm">{r.doctor_name || r.doctor_id}</span>,
    },
    {
      key: "date",
      header: "Date",
      render: (r) => <span className="font-mono text-xs">{r.date} {r.start_time}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={(query.data?.appointments.length ?? 0) === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] disabled:opacity-50 text-xs font-semibold text-[#0F1F2E] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {query.isLoading ? (
        <SkeletonRows count={5} />
      ) : query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError ? query.error.message : "Failed to load reports."
          }
          statusCode={query.error instanceof ApiClientError ? query.error.status : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#0F1F2E]">Department Performance</h2>
              {(query.data?.departments.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B]">No department metrics recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0] text-xs">
                  {query.data?.departments.map((d, i) => (
                    <li key={String(d.department_id || i)} className="py-2.5 flex justify-between">
                      <span className="font-semibold text-[#0F1F2E]">{String(d.name || "—")}</span>
                      <span className="font-mono text-[#334155]">
                        {String(d.total_appointments ?? 0)} total /{" "}
                        {String(d.completed_appointments ?? 0)} completed
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#0F1F2E]">Doctor Activity</h2>
              {(query.data?.doctors.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B]">No doctor activity metrics recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0] text-xs">
                  {query.data?.doctors.map((d, i) => (
                    <li key={String(d.doctor_id || i)} className="py-2.5 flex justify-between">
                      <span className="font-semibold text-[#0F1F2E]">{String(d.name || "—")}</span>
                      <span className="font-mono text-[#334155]">
                        {String(d.total ?? 0)} visits ({String(d.completed ?? 0)} completed)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <DataTable
            rows={query.data?.appointments ?? []}
            columns={columns}
            rowKey={(r) => r.id}
            emptyTitle="No report rows"
            emptyDescription="No appointments match the selected reporting timeframe."
          />
        </>
      )}
    </div>
  );
}
