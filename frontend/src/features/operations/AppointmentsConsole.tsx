"use client";

import React, { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Search, X } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Appointment, AppointmentStatus } from "@/types/api";

const STATUS_OPTIONS: (AppointmentStatus | "ALL")[] = [
  "ALL",
  "PENDING",
  "APPROVED",
  "RESCHEDULE_REQUESTED",
  "RESCHEDULED",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
];

export default function AppointmentsConsole() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalAppt, setModalAppt] = useState<{
    appt: Appointment;
    action: "REJECT" | "CANCEL";
  } | null>(null);
  const [reasonText, setReasonText] = useState("");

  const query = useQuery({
    queryKey: ["admin", "appointments", profile?.id, statusFilter, debouncedSearch, dateFilter, page],
    enabled: Boolean(profile?.id),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      executeAuthenticated(async (token) =>
        healthcareApi.listAllAppointments(token, {
          status: statusFilter === "ALL" ? undefined : statusFilter,
          search: debouncedSearch.trim() || undefined,
          date: dateFilter || undefined,
          page,
          page_size: 15,
        })
      ),
  });

  const handleApprove = async (appt: Appointment) => {
    setActionError("");
    setBusyId(appt.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.approveAppointment(token, appt.id, "Approved via operations console");
      void queryClient.invalidateQueries({ queryKey: ["admin", "appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to approve appointment.");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalAppt) return;
    setActionError("");
    setBusyId(modalAppt.appt.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      if (modalAppt.action === "REJECT") {
        await healthcareApi.rejectAppointment(token, modalAppt.appt.id, reasonText.trim());
      } else {
        await healthcareApi.cancelAppointment(token, modalAppt.appt.id, reasonText.trim());
      }
      setModalAppt(null);
      setReasonText("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  };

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
      key: "patient",
      header: "Patient",
      render: (a) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{a.patient_name || a.patient_id}</p>
          <p className="text-xs text-[#64748B] truncate max-w-[200px]">{a.reason}</p>
        </div>
      ),
    },
    {
      key: "doctor",
      header: "Doctor & Dept",
      render: (a) => (
        <div>
          <p className="font-medium text-[#0F1F2E]">{a.doctor_name || a.doctor_id}</p>
          <p className="text-xs text-[#64748B]">{a.department_name || a.department_id}</p>
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Date & Slot",
      render: (a) => (
        <span className="font-mono text-xs text-[#334155]">
          {a.date} {a.start_time}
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
      header: "Actions",
      render: (a) => {
        const canApprove = a.status === "PENDING" || a.status === "RESCHEDULE_REQUESTED";
        const canCancel =
          a.status === "PENDING" ||
          a.status === "APPROVED" ||
          a.status === "RESCHEDULED" ||
          a.status === "RESCHEDULE_REQUESTED";

        return (
          <div className="flex flex-wrap gap-1.5">
            {canApprove && (
              <>
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => void handleApprove(a)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => {
                    setReasonText("");
                    setModalAppt({ appt: a, action: "REJECT" });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-[#B91C1C] text-xs font-semibold cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Reject</span>
                </button>
              </>
            )}
            {canCancel && (
              <button
                type="button"
                disabled={busyId === a.id}
                onClick={() => {
                  setReasonText("");
                  setModalAppt({ appt: a, action: "CANCEL" });
                }}
                className="px-2.5 py-1 rounded-md border border-[#E2E8F0] text-xs font-medium text-[#334155] hover:bg-[#F7F9FB] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
          {actionError}
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                statusFilter === st
                  ? "bg-[#1B56DB] text-white"
                  : "bg-[#F7F9FB] text-[#64748B] hover:text-[#0F1F2E]"
              }`}
            >
              {st.replace(/_/g, " ")}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs"
          />
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="search"
              placeholder="Search reference, doctor, patient..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs w-full sm:w-60 focus:bg-white focus:outline-none focus:border-[#1B56DB]"
            />
          </div>
        </div>
      </div>

      {query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError
              ? query.error.message
              : "Failed to load appointments."
          }
          statusCode={query.error instanceof ApiClientError ? query.error.status : undefined}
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
          emptyTitle="No matching appointments"
          emptyDescription="No appointments match the selected filter criteria."
        />
      )}

      {modalAppt && (
        <div className="fixed inset-0 z-50 bg-[#0F1F2E]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmModal}
            className="bg-white border border-[#E2E8F0] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#0F1F2E]">
              {modalAppt.action === "REJECT" ? "Reject Appointment" : "Cancel Appointment"}
            </h2>
            <p className="text-xs text-[#64748B]">
              Reference:{" "}
              <span className="font-mono font-semibold text-[#0F1F2E]">
                {modalAppt.appt.appointment_reference}
              </span>
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Reason {modalAppt.action === "REJECT" ? "(required)" : "(optional)"}
              </label>
              <textarea
                required={modalAppt.action === "REJECT"}
                minLength={modalAppt.action === "REJECT" ? 3 : undefined}
                rows={3}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Enter reason for status update..."
                className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalAppt(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#334155] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={busyId === modalAppt.appt.id}
                className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm {modalAppt.action === "REJECT" ? "Rejection" : "Cancellation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
