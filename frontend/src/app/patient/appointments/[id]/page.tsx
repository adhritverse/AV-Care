"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, XCircle } from "lucide-react";
import PatientPortalShell from "@/components/layout/PatientPortalShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function PatientAppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newSlot, setNewSlot] = useState("");
  const [reason, setReason] = useState("");

  const detailQuery = useQuery({
    queryKey: ["patient", "appointment", profile?.id, id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getAppointment(token, id);
        return res.data;
      }),
  });

  const availQuery = useQuery({
    queryKey: ["appointment", "availability", detailQuery.data?.doctor_id, newDate],
    enabled: Boolean(showReschedule && detailQuery.data?.doctor_id && newDate),
    queryFn: async () => {
      const docId = detailQuery.data?.doctor_id;
      if (!docId || !newDate) return null;
      const res = await healthcareApi.getDoctorAvailability(docId, newDate);
      return res.data;
    },
  });

  const handleCancel = async () => {
    setActionError("");
    setBusy(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.cancelAppointment(token, id, "Cancelled by patient via portal");
      await queryClient.invalidateQueries({ queryKey: ["patient"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "patient"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not cancel visit.");
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setBusy(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.rescheduleAppointment(token, id, {
        date: newDate,
        start_time: newSlot,
        reason: reason.trim() || "Rescheduled by patient",
      });
      setShowReschedule(false);
      await queryClient.invalidateQueries({ queryKey: ["patient"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "patient"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not reschedule visit.");
    } finally {
      setBusy(false);
    }
  };

  const appt = detailQuery.data;
  const canModify =
    appt && (appt.status === "PENDING" || appt.status === "APPROVED" || appt.status === "RESCHEDULED");

  return (
    <PatientPortalShell title="Appointment Details" subtitle="Review consultation details and visit timeline.">
      <div className="space-y-5">
        <Link
          href="/patient/appointments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B56DB]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to My Appointments</span>
        </Link>

        {detailQuery.isLoading ? (
          <SkeletonRows count={4} />
        ) : detailQuery.isError || !appt ? (
          <ErrorState
            message={
              detailQuery.error instanceof ApiClientError
                ? detailQuery.error.message
                : "Appointment could not be loaded."
            }
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {actionError && (
              <p className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                {actionError}
              </p>
            )}

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#64748B]">
                    {appt.appointment_reference}
                  </span>
                  <h2 className="text-xl font-bold text-[#0F1F2E] mt-1">
                    {appt.doctor_name || appt.doctor_id}
                  </h2>
                  <p className="text-sm text-[#64748B]">
                    {appt.department_name || appt.department_id}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E2E8F0] text-sm">
                <div>
                  <p className="text-xs text-[#64748B]">Scheduled Date & Time</p>
                  <p className="font-mono font-semibold text-[#0F1F2E] mt-0.5">
                    {appt.date} &bull; {appt.start_time} – {appt.end_time}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Visit Reason</p>
                  <p className="text-[#0F1F2E] mt-0.5">{appt.reason}</p>
                </div>
              </div>

              {appt.status === "PENDING" || appt.status === "RESCHEDULE_REQUESTED" ? (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-200 text-xs text-[#92400E] space-y-1">
                  <p className="font-semibold">Awaiting Specialist Confirmation</p>
                  <p>
                    Your requested slot is reserved and pending confirmation from{" "}
                    <strong>{appt.doctor_name || "your assigned doctor"}</strong> or the hospital
                    care coordination desk.
                  </p>
                </div>
              ) : null}

              {appt.status === "REJECTED" && (
                <div className="p-4 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C] space-y-1">
                  <p className="font-semibold">Appointment Request Declined</p>
                  <p>
                    {appt.rejection_reason ||
                      "This consultation request could not be confirmed by the doctor or hospital care desk. You may book another available slot."}
                  </p>
                </div>
              )}

              {appt.consultation_notes && (
                <div className="p-4 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] text-xs space-y-1">
                  <p className="font-semibold text-[#0F1F2E]">Clinician Consultation Summary</p>
                  <p className="text-[#334155]">{appt.consultation_notes}</p>
                </div>
              )}

              {canModify && (
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowReschedule((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#0F1F2E] hover:bg-[#F7F9FB] cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4 text-[#1B56DB]" />
                    <span>Reschedule Visit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCancel()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-[#B91C1C] cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Cancel Visit</span>
                  </button>
                </div>
              )}
            </div>

            {showReschedule && (
              <form
                onSubmit={handleReschedule}
                className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-[#0F1F2E]">Choose New Date & Time Slot</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split("T")[0]}
                    value={newDate}
                    onChange={(e) => {
                      setNewDate(e.target.value);
                      setNewSlot("");
                    }}
                    className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                  <select
                    required
                    value={newSlot}
                    onChange={(e) => setNewSlot(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  >
                    <option value="">
                      {availQuery.isLoading ? "Loading slots..." : "Select Available Slot *"}
                    </option>
                    {(availQuery.data?.available_slots ?? []).map((s) => (
                      <option key={s.start_time} value={s.start_time}>
                        {s.start_time} – {s.end_time}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  placeholder="Reason for rescheduling (optional)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReschedule(false)}
                    className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !newSlot}
                    className="px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Reschedule
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-bold text-[#0F1F2E]">Status History</h3>
              {(appt.history?.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B]">No status transitions recorded.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {appt.history?.map((h, i) => (
                    <li key={i} className="p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] flex justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#0F1F2E]">{h.status}</span>
                        {h.reason && <span className="text-[#64748B]"> &mdash; {h.reason}</span>}
                      </div>
                      <span className="font-mono text-[#64748B] shrink-0">
                        {new Date(h.timestamp).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </PatientPortalShell>
  );
}
