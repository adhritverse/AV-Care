"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import DoctorShell from "@/components/layout/DoctorShell";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function DoctorMedicalRecordsPage() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [prescription, setPrescription] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const recordsQuery = useQuery({
    queryKey: ["doctor", "medical-records", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listMedicalRecords(token, { page: 1, page_size: 30 });
        return res.data;
      }),
  });

  const apptsQuery = useQuery({
    queryKey: ["doctor", "appointments-for-records", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listDoctorMyAppointments(token, { page: 1, page_size: 100 });
        return res.data;
      }),
  });

  const uniquePatients = Array.from(
    new Map(
      (apptsQuery.data ?? []).map((a) => [
        a.patient_id,
        { id: a.patient_id, name: a.patient_name || a.patient_id },
      ])
    ).values()
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.createMedicalRecord(token, {
        patient_id: patientId,
        appointment_id: appointmentId || undefined,
        diagnosis: diagnosis.trim(),
        notes: notes.trim() || undefined,
        prescription: prescription.trim() || undefined,
      });
      setShowForm(false);
      setPatientId("");
      setAppointmentId("");
      setDiagnosis("");
      setNotes("");
      setPrescription("");
      await queryClient.invalidateQueries({ queryKey: ["doctor", "medical-records"] });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Failed to save clinical medical record."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorShell
      title="Clinical Notes & Medical Records"
      subtitle="Document diagnosis, consultation notes, and prescriptions for your assigned patients."
      actions={
        <button
          type="button"
          onClick={() => setShowForm((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Medical Record</span>
        </button>
      }
    >
      <div className="space-y-6">
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-[#0F1F2E]">Create Medical Record</h2>
            {errorMsg && (
              <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                {errorMsg}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              >
                <option value="">Select Assigned Patient *</option>
                {uniquePatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={appointmentId}
                onChange={(e) => setAppointmentId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              >
                <option value="">Link Appointment (optional)</option>
                {(apptsQuery.data ?? [])
                  .filter((a) => !patientId || a.patient_id === patientId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.appointment_reference} &bull; {a.date}
                    </option>
                  ))}
              </select>
            </div>

            <input
              required
              placeholder="Diagnosis / Assessment Summary *"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <textarea
              rows={3}
              placeholder="Clinical Notes & Advice"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              placeholder="Prescription (optional)"
              value={prescription}
              onChange={(e) => setPrescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? "Saving..." : "Publish Record"}
              </button>
            </div>
          </form>
        )}

        {recordsQuery.isLoading ? (
          <SkeletonRows count={4} />
        ) : recordsQuery.isError ? (
          <ErrorState
            message={
              recordsQuery.error instanceof ApiClientError
                ? recordsQuery.error.message
                : "Failed to load medical records."
            }
            onRetry={() => void recordsQuery.refetch()}
          />
        ) : (recordsQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            title="No clinical records documented"
            description="Create a medical record after a consultation to publish diagnosis and prescriptions securely to the patient."
          />
        ) : (
          <div className="space-y-4">
            {recordsQuery.data?.map((rec) => (
              <div
                key={rec.id}
                className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span className="font-mono">Patient ID: {rec.patient_id}</span>
                  <span>{rec.created_at ? new Date(rec.created_at).toLocaleDateString() : ""}</span>
                </div>
                <h3 className="text-base font-bold text-[#0F1F2E]">
                  {rec.diagnosis || "Clinical Consultation"}
                </h3>
                {rec.notes && <p className="text-sm text-[#334155]">{rec.notes}</p>}
                {rec.prescription && (
                  <p className="text-xs font-mono text-[#0D9488] bg-[#F0FDFA] p-2.5 rounded-lg">
                    Rx: {rec.prescription}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DoctorShell>
  );
}
