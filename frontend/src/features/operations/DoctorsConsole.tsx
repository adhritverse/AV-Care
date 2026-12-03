"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail, Plus, RefreshCw, XCircle } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/StateFeedback";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Doctor } from "@/types/api";

export default function DoctorsConsole({ canArchive = false }: { canArchive?: boolean }) {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    qualification: "",
    specialization: "",
    department_id: "",
    experience: "",
    biography: "",
    email: "",
    phone: "",
  });

  const doctorsQuery = useQuery({
    queryKey: ["admin", "doctors", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listDoctors(
          { status: "ALL", page: 1, page_size: 50 },
          token
        );
        return res.data;
      }),
  });

  const deptsQuery = useQuery({
    queryKey: ["public", "departments", "active"],
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ACTIVE", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const res = await healthcareApi.createDoctor(token, {
        name: form.name.trim(),
        qualification: form.qualification.trim(),
        specialization: form.specialization.trim(),
        department_id: form.department_id,
        experience: form.experience.trim(),
        biography: form.biography.trim() || undefined,
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
      });
      setShowCreate(false);
      setForm({
        name: "",
        qualification: "",
        specialization: "",
        department_id: "",
        experience: "",
        biography: "",
        email: "",
        phone: "",
      });
      setSuccessMsg(
        res.data.onboarding_message ||
        `Doctor profile created and onboarding invitation sent to ${res.data.email || "clinician"}.`
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to create doctor.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (doc: Doctor) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(doc.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const nextStatus = doc.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      await healthcareApi.updateDoctor(token, doc.id, { status: nextStatus });
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not update doctor status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (doc: Doctor) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(doc.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      await healthcareApi.archiveDoctor(token, doc.id);
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not archive doctor.");
    } finally {
      setBusyId(null);
    }
  };

  const handleResendInvite = async (doc: Doctor) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(doc.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const res = await healthcareApi.resendDoctorInvite(token, doc.id);
      setSuccessMsg(res.data.message || `Fresh invitation sent to ${doc.email || doc.name}.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not resend invitation.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeInvite = async (doc: Doctor) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(doc.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      await healthcareApi.revokeDoctorInvite(token, doc.id);
      setSuccessMsg(`Onboarding invitation revoked for ${doc.email || doc.name}.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not revoke invitation.");
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnDef<Doctor>[] = [
    {
      key: "name",
      header: "Doctor",
      render: (d) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{d.name}</p>
          <p className="text-xs text-[#64748B] font-mono">{d.doctor_code}</p>
          {d.email && <p className="text-xs text-[#64748B]">{d.email}</p>}
        </div>
      ),
    },
    {
      key: "spec",
      header: "Specialization & Department",
      render: (d) => (
        <div>
          <p className="text-sm text-[#0F1F2E]">{d.specialization}</p>
          <p className="text-xs text-[#64748B]">{d.department_name || d.department_id}</p>
        </div>
      ),
    },
    {
      key: "onboarding",
      header: "Account Onboarding",
      render: (d) => {
        const badgeStatus =
          d.invitation_status === "EXPIRED"
            ? "EXPIRED"
            : d.account_status && d.account_status !== "UNLINKED"
              ? d.account_status
              : d.invitation_status || "UNLINKED";
        return (
          <div className="space-y-1">
            <StatusBadge status={badgeStatus} patientFriendly={false} />
            {d.account_status === "INVITED" && d.expires_at && (
              <p className="text-[11px] text-[#64748B]">
                Expires {new Date(d.expires_at).toLocaleDateString()}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Directory Status",
      render: (d) => <StatusBadge status={d.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (d) => {
        const rowBusy = busyId === d.id;
        const canInviteAction =
          d.account_status === "INVITED" ||
          d.account_status === "PENDING" ||
          d.invitation_status === "EXPIRED" ||
          d.invitation_status === "REVOKED" ||
          (d.account_status === "UNLINKED" && Boolean(d.email));
        return (
          <div className="flex flex-wrap gap-1.5">
            {canInviteAction && (
              <button
                type="button"
                disabled={rowBusy}
                onClick={() => void handleResendInvite(d)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFF4FF] hover:bg-blue-100 text-xs font-semibold text-[#1B56DB] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${rowBusy ? "animate-spin" : ""}`} />
                <span>{rowBusy ? "Sending..." : "Resend Invite"}</span>
              </button>
            )}
            {d.account_status === "INVITED" && (
              <button
                type="button"
                disabled={rowBusy}
                onClick={() => void handleRevokeInvite(d)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="w-3 h-3" />
                <span>Revoke</span>
              </button>
            )}
            {d.status !== "ARCHIVED" && (
              <button
                type="button"
                disabled={rowBusy}
                onClick={() => void handleToggleStatus(d)}
                className="px-2.5 py-1 rounded-md border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-[#F7F9FB] disabled:opacity-50 cursor-pointer"
              >
                {rowBusy ? "Updating..." : d.status === "ACTIVE" ? "Set Inactive" : "Activate"}
              </button>
            )}
            {canArchive && d.status !== "ARCHIVED" && (
              <button
                type="button"
                disabled={rowBusy}
                onClick={() => void handleArchive(d)}
                className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                {rowBusy ? "Working..." : "Archive"}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#64748B]">
          Create doctor profiles and send passwordless Clerk onboarding links so clinicians set their own passwords securely.
        </p>
        <button
          type="button"
          onClick={() => {
            setShowCreate((p) => !p);
            setErrorMsg("");
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Doctor</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">Create &amp; Invite Doctor</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Clerk will email a time-limited single-use onboarding link to the doctor so they can create their own password directly. Passwords are never handled or stored in AV Care.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              required
              placeholder="Full Name (e.g., Dr. Arjun Nair) *"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              type="email"
              required
              placeholder="Clinician Email (Clerk invite sent) *"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              placeholder="Phone (optional)"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              required
              placeholder="Qualification (e.g., MD Cardiology) *"
              value={form.qualification}
              onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              required
              placeholder="Specialization *"
              value={form.specialization}
              onChange={(e) => setForm((f) => ({ ...f, specialization: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <select
              required
              value={form.department_id}
              onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            >
              <option value="">Select Department *</option>
              {(deptsQuery.data ?? []).map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Experience (e.g., 12 years) *"
              value={form.experience}
              onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm sm:col-span-2 lg:col-span-3"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Clinical biography (optional)"
            value={form.biography}
            onChange={(e) => setForm((f) => ({ ...f, biography: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{saving ? "Sending Onboarding Invite..." : "Create & Invite Doctor"}</span>
            </button>
          </div>
        </form>
      )}

      {doctorsQuery.isError ? (
        <ErrorState
          message={
            doctorsQuery.error instanceof ApiClientError
              ? doctorsQuery.error.message
              : "Failed to load doctors."
          }
          statusCode={doctorsQuery.error instanceof ApiClientError ? doctorsQuery.error.status : undefined}
          onRetry={() => void doctorsQuery.refetch()}
        />
      ) : (
        <DataTable
          rows={doctorsQuery.data ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={doctorsQuery.isLoading}
          emptyTitle="No doctors in directory yet"
          emptyDescription="Add an active specialist profile to make slots available for patient booking."
        />
      )}
    </div>
  );
}
