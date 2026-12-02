"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Search } from "lucide-react";
import DoctorShell from "@/components/layout/DoctorShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment } from "@/types/api";

export default function DoctorAppointmentsPage() {
  const { getFreshToken } = useAuthSession();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(1);
  const [inspectApptId, setInspectApptId] = useState<string | null>(null);

  const [completing, setCompleting] = useState<Appointment | null>(null);
  const [targetStatus, setTargetStatus] = useState<"COMPLETED" | "NO_SHOW">("COMPLETED");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  const apptsQuery = useQuery({
    queryKey: ["doctor", "appointments", statusFilter, dateFilter, debouncedSearch, page],
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      return healthcareApi.listDoctorMyAppointments(token, {
        status: statusFilter || undefined,
        date: dateFilter || undefined,
        search: debouncedSearch.trim() || undefined,
        page,
        page_size: 20,
      });
    },
  });

  const detailQuery = useQuery({
    queryKey: ["doctor", "appointment-detail", inspectApptId],
    enabled: Boolean(inspectApptId),
    queryFn: async () => {
      if (!inspectApptId) return null;
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const [apptRes, histRes] = await Promise.all([
        healthcareApi.getAppointment(token, inspectApptId),
        healthcareApi.getAppointmentHistory(token, inspectApptId),
      ]);
      return { appt: apptRes.data, history: histRes.data.history };
    },
  });

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completing) return;
    setActionError("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.completeAppointment(token, completing.id, {
        status: targetStatus,
        diagnosis: diagnosis.trim() || undefined,
        consultation_notes: notes.trim() || undefined,
      });
      setCompleting(null);
      setDiagnosis("");
      setNotes("");
      void queryClient.invalidateQueries({ queryKey: ["doctor", "appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "doctor"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to complete appointment.");
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<Appointment>[] = [
    {
      key: "ref",
      header: "Reference",
      render: (a) => <span className="font-mono text-xs font-semibold">{a.appointment_reference}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: (a) => (
        <div>
          <Link
            href={`/doctor/patients/${a.patient_id}`}
            className="font-semibold text-[#0F1F2E] hover:text-[#1B56DB] block"
          >
            {a.patient_name || a.patient_id}
          </Link>
          <p className="text-xs text-[#64748B] truncate max-w-[220px]">{a.reason}</p>
        </div>
      ),
    },
    {
      key: "slot",
      header: "Date & Time",
      render: (a) => (
        <span className="font-mono text-xs text-[#334155]">
          {a.date} {a.start_time} – {a.end_time}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "actions",
      header: "Consultation",
      render: (a) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setInspectApptId(a.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] text-xs font-semibold text-[#334155] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Details</span>
          </button>
          {(a.status === "APPROVED" || a.status === "RESCHEDULED") && (
            <button
              type="button"
              onClick={() => {
                setCompleting(a);
                setTargetStatus("COMPLETED");
                setDiagnosis("");
                setNotes("");
                setActionError("");
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Complete Visit</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DoctorShell
      title="My Appointments"
      subtitle="Review assigned patient consultations and finalize completed or missed visits."
    >
      <div className="space-y-5">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="NO_SHOW">No Show</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs"
            />
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="search"
              placeholder="Search patient or reference..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs w-60"
            />
          </div>
        </div>

        {apptsQuery.isError ? (
          <ErrorState
            message={
              apptsQuery.error instanceof ApiClientError
                ? apptsQuery.error.message
                : "Failed to load doctor appointments."
            }
            onRetry={() => void apptsQuery.refetch()}
          />
        ) : (
          <DataTable
            rows={apptsQuery.data?.data ?? []}
            columns={columns}
            rowKey={(r) => r.id}
            loading={apptsQuery.isLoading}
            meta={apptsQuery.data?.meta}
            onPageChange={setPage}
            emptyTitle="No assigned appointments"
            emptyDescription="Appointments booked with you will appear here."
          />
        )}

        {inspectApptId && (
          <div className="fixed inset-0 z-50 bg-[#0F1F2E]/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F1F2E]">Appointment Details &amp; History</h2>
                <button
                  type="button"
                  onClick={() => setInspectApptId(null)}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0F1F2E] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {detailQuery.isLoading ? (
                <p className="text-xs text-[#64748B] py-4">Loading appointment details...</p>
              ) : detailQuery.data ? (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] space-y-1">
                    <p className="font-semibold text-[#0F1F2E]">
                      {detailQuery.data.appt.patient_name} &bull; {detailQuery.data.appt.appointment_reference}
                    </p>
                    <p className="text-[#334155]">
                      {detailQuery.data.appt.date} {detailQuery.data.appt.start_time} &ndash; {detailQuery.data.appt.end_time}
                    </p>
                    <p className="text-[#64748B]">Reason: {detailQuery.data.appt.reason}</p>
                    {detailQuery.data.appt.notes && (
                      <p className="text-[#64748B]">Patient Notes: {detailQuery.data.appt.notes}</p>
                    )}
                    <Link
                      href={`/doctor/patients/${detailQuery.data.appt.patient_id}`}
                      className="inline-block text-[#1B56DB] font-semibold hover:underline pt-1"
                    >
                      Open Patient Clinical Chart &rarr;
                    </Link>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    <p className="font-semibold text-[#334155]">Status History</p>
                    {detailQuery.data.history.map((h, idx) => (
                      <div key={idx} className="p-2 rounded-lg border border-[#E2E8F0] flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#0F1F2E]">{h.status}</span>
                          {h.reason && <span className="text-[#64748B]"> &mdash; {h.reason}</span>}
                        </div>
                        <span className="text-[10px] text-[#64748B] font-mono">
                          {new Date(h.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {completing && (
          <div className="fixed inset-0 z-50 bg-[#0F1F2E]/50 flex items-center justify-center p-4">
            <form
              onSubmit={handleCompleteSubmit}
              className="bg-white border border-[#E2E8F0] rounded-2xl max-w-lg w-full p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-[#0F1F2E]">Finalize Consultation</h2>
              <p className="text-xs text-[#64748B]">
                Patient: <strong>{completing.patient_name || completing.patient_id}</strong> &bull;{" "}
                <span className="font-mono">{completing.appointment_reference}</span>
              </p>

              {actionError && (
                <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                  {actionError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Outcome</label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as "COMPLETED" | "NO_SHOW")}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                >
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="NO_SHOW">NO_SHOW</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Diagnosis Summary
                </label>
                <input
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Primary clinical finding..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Consultation Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations, instructions, and next steps..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompleting(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Consultation"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DoctorShell>
  );
}
