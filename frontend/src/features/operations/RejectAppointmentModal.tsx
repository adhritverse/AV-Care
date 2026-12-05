"use client";

import React from "react";
import type { Appointment } from "@/types/api";

interface RejectAppointmentModalProps {
  appointment: Appointment | null;
  reason: string;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
  busy: boolean;
  error?: string;
}

export function RejectAppointmentModal({
  appointment,
  reason,
  onReasonChange,
  onCancel,
  onSubmit,
  busy,
  error,
}: RejectAppointmentModalProps) {
  if (!appointment) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0F1F2E]/50 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white border border-[#E2E8F0] rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-[#0F1F2E]">Decline Appointment Request</h2>
        <p className="text-xs text-[#64748B]">
          Patient: <strong>{appointment.patient_name || appointment.patient_id}</strong> &bull;{" "}
          <span className="font-mono">{appointment.appointment_reference}</span>
        </p>
        {error && (
          <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
            {error}
          </p>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Reason for declining *
          </label>
          <textarea
            required
            minLength={3}
            rows={3}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Provide a clear explanation for the patient..."
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
          >
            {busy ? "Declining..." : "Confirm Rejection"}
          </button>
        </div>
      </form>
    </div>
  );
}
