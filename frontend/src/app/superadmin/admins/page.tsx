"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail, Plus, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { AuthUserProfile } from "@/types/api";

export default function SuperAdminAdminsPage() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [showInviteForm, setShowInviteForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "ADMIN" as "ADMIN" | "SUPER_ADMIN",
  });

  const adminsQuery = useQuery({
    queryKey: ["superadmin", "admins", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listAdmins(token);
        return res.data;
      }),
  });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      const res = await healthcareApi.inviteAdmin(token, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        role: form.role,
      });
      setShowInviteForm(false);
      setForm({ name: "", email: "", phone: "", role: "ADMIN" });
      setSuccessMsg(res.data.message || res.message);
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "admins"] });
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Could not send administrator invitation."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResend = async (admin: AuthUserProfile) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyRowId(admin.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      const res = await healthcareApi.resendAdminInvite(token, admin.id);
      setSuccessMsg(res.data.message || `Invitation resent to ${admin.email}.`);
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "admins"] });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Could not resend invitation."
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleRevoke = async (admin: AuthUserProfile) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyRowId(admin.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.revokeAdminInvite(token, admin.id);
      setSuccessMsg(`Pending invitation revoked for ${admin.email}.`);
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "admins"] });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Could not revoke invitation."
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const columns: ColumnDef<AuthUserProfile>[] = [
    {
      key: "name",
      header: "Administrator",
      render: (a) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{a.name}</p>
          <p className="text-xs text-[#64748B]">{a.email}</p>
        </div>
      ),
    },
    {
      key: "clerk",
      header: "Clerk Account",
      render: (a) =>
        a.clerk_user_id.startsWith("pending_invite:") ? (
          <span className="text-xs text-amber-700 font-medium">Awaiting onboarding</span>
        ) : (
          <span className="font-mono text-xs text-[#64748B]">{a.clerk_user_id}</span>
        ),
    },
    {
      key: "role",
      header: "Role",
      render: (a) => (
        <span className="px-2.5 py-0.5 rounded-full bg-[#EFF4FF] text-[#1B56DB] text-xs font-semibold">
          {a.role}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => {
        const displayStatus =
          a.status === "INVITED" && a.invitation_status === "EXPIRED"
            ? "EXPIRED"
            : a.status;
        return (
          <div className="space-y-1">
            <StatusBadge status={displayStatus} patientFriendly={false} />
            {a.status === "INVITED" && a.expires_at && (
              <p className="text-[11px] text-[#64748B]">
                Expires {new Date(a.expires_at).toLocaleDateString()}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Onboarding Actions",
      render: (a) => {
        const isPendingOrExpired =
          a.status === "INVITED" ||
          a.status === "PENDING" ||
          a.clerk_user_id.startsWith("pending_invite:");
        if (!isPendingOrExpired) {
          return <span className="text-xs text-[#64748B]">Onboarded</span>;
        }
        const rowBusy = busyRowId === a.id;
        return (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={rowBusy}
              onClick={() => void handleResend(a)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFF4FF] hover:bg-blue-100 disabled:opacity-50 text-xs font-semibold text-[#1B56DB] cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${rowBusy ? "animate-spin" : ""}`} />
              <span>{rowBusy ? "Sending..." : "Resend Invite"}</span>
            </button>
            {a.status === "INVITED" && (
              <button
                type="button"
                disabled={rowBusy}
                onClick={() => void handleRevoke(a)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-red-50 disabled:opacity-50 text-xs font-semibold text-[#B91C1C] cursor-pointer"
              >
                <XCircle className="w-3 h-3" />
                <span>Revoke</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <SuperAdminShell
      title="Administrators & Onboarding"
      subtitle="Invite Hospital Admins securely by email. Invited Admins set their own password directly via Clerk."
      actions={
        <button
          type="button"
          onClick={() => {
            setShowInviteForm((p) => !p);
            setErrorMsg("");
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Invite Admin</span>
        </button>
      }
    >
      <div className="space-y-5">
        {successMsg && (
          <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        {showInviteForm && (
          <form
            onSubmit={handleInvite}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#0F1F2E]">
                  Invite Hospital Administrator
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Clerk will email a time-limited single-use onboarding link so the administrator can
                  create their own password securely. Passwords are never generated or stored in
                  MongoDB.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  minLength={2}
                  placeholder="e.g., Priya Nair"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm focus:bg-white focus:outline-none focus:border-[#1B56DB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="admin@hospital.org"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm focus:bg-white focus:outline-none focus:border-[#1B56DB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Phone (Optional)
                </label>
                <input
                  placeholder="+91 ..."
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm focus:bg-white focus:outline-none focus:border-[#1B56DB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Assigned Role
                </label>
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, role: e.target.value as "ADMIN" | "SUPER_ADMIN" }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                >
                  <option value="ADMIN">ADMIN (Hospital Admin)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowInviteForm(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{saving ? "Sending Invitation..." : "Send Invitation"}</span>
              </button>
            </div>
          </form>
        )}

        {adminsQuery.isError ? (
          <ErrorState
            message={
              adminsQuery.error instanceof ApiClientError
                ? adminsQuery.error.message
                : "Failed to load administrator roster."
            }
            statusCode={adminsQuery.error instanceof ApiClientError ? adminsQuery.error.status : undefined}
            onRetry={() => void adminsQuery.refetch()}
          />
        ) : (
          <DataTable
            rows={adminsQuery.data ?? []}
            columns={columns}
            rowKey={(r) => r.id}
            loading={adminsQuery.isLoading}
            emptyTitle="No administrator accounts found"
            emptyDescription="Invite a Hospital Admin by name and email to delegate daily operations."
          />
        )}
      </div>
    </SuperAdminShell>
  );
}
