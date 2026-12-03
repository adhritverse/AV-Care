"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/StateFeedback";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Department } from "@/types/api";

export default function DepartmentsConsole({ canArchive = false }: { canArchive?: boolean }) {
  const { profile, getFreshToken } = useAuthSession();
  const queryClient = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    long_description: "",
    equipment: "",
  });

  const deptsQuery = useQuery({
    queryKey: ["admin", "departments", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ALL", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      await healthcareApi.createDepartment(token, {
        name: form.name.trim(),
        description: form.description.trim(),
        long_description: form.long_description.trim() || undefined,
        equipment: form.equipment.trim() || undefined,
      });
      setShowCreate(false);
      setForm({ name: "", description: "", long_description: "", equipment: "" });
      void queryClient.invalidateQueries({ queryKey: ["admin", "departments"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to create department.");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (dept: Department) => {
    setErrorMsg("");
    setBusyId(dept.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      await healthcareApi.archiveDepartment(token, dept.id);
      void queryClient.invalidateQueries({ queryKey: ["admin", "departments"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to archive department.");
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnDef<Department>[] = [
    {
      key: "name",
      header: "Department",
      render: (d) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{d.name}</p>
          <p className="text-xs text-[#64748B] font-mono">/{d.slug}</p>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (d) => <p className="text-xs text-[#334155] line-clamp-2 max-w-md">{d.description}</p>,
    },
    {
      key: "doctors",
      header: "Active Doctors",
      render: (d) => <span className="font-mono text-xs">{d.doctor_count ?? 0}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (d) => <StatusBadge status={d.status} />,
    },
    ...(canArchive
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (d: Department) =>
              d.status !== "ARCHIVED" ? (
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => void handleArchive(d)}
                  className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-[#B91C1C] disabled:opacity-50 cursor-pointer"
                >
                  {busyId === d.id ? "Archiving..." : "Archive"}
                </button>
              ) : (
                <span className="text-xs text-[#64748B]">Archived</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#64748B]">
          Maintain hospital clinical departments, diagnostic summaries, and specialty divisions.
        </p>
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Department</span>
        </button>
      </div>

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
          <h2 className="text-base font-bold text-[#0F1F2E]">Create Department</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Department Name (e.g., Cardiology) *"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              placeholder="Diagnostic Equipment Summary (optional)"
              value={form.equipment}
              onChange={(e) => setForm((f) => ({ ...f, equipment: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
          </div>
          <input
            required
            placeholder="Short Summary *"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
          <textarea
            rows={2}
            placeholder="Detailed clinical overview (optional)"
            value={form.long_description}
            onChange={(e) => setForm((f) => ({ ...f, long_description: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? "Saving..." : "Create Department"}
            </button>
          </div>
        </form>
      )}

      {deptsQuery.isError ? (
        <ErrorState
          message={
            deptsQuery.error instanceof ApiClientError
              ? deptsQuery.error.message
              : "Failed to load departments."
          }
          onRetry={() => void deptsQuery.refetch()}
        />
      ) : (
        <DataTable
          rows={deptsQuery.data ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={deptsQuery.isLoading}
          emptyTitle="No departments configured"
          emptyDescription="Add your first clinical department to enable specialist directory and appointment scheduling."
        />
      )}
    </div>
  );
}
