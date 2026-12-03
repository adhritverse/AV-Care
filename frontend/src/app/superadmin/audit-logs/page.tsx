"use client";

import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { AuditLogEntry } from "@/types/api";

export default function SuperAdminAuditLogsPage() {
  const { profile, executeAuthenticated } = useAuthSession();
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ["superadmin", "audit-logs", profile?.id, actionFilter, resourceFilter, page],
    enabled: Boolean(profile?.id),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      executeAuthenticated(async (token) =>
        healthcareApi.listAuditLogs(token, {
          action: actionFilter.trim() || undefined,
          resource_type: resourceFilter.trim() || undefined,
          page,
          page_size: 25,
        })
      ),
  });

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: "timestamp",
      header: "Timestamp",
      render: (l) => (
        <span className="font-mono text-xs text-[#64748B]">
          {l.timestamp ? new Date(l.timestamp).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (l) => (
        <span className="font-mono text-xs font-semibold text-[#0F1F2E]">{l.action}</span>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (l) => (
        <div>
          <span className="text-xs font-semibold text-[#1B56DB]">{l.actor_role || "SYSTEM"}</span>
          <p className="font-mono text-[11px] text-[#64748B]">{l.actor_user_id}</p>
        </div>
      ),
    },
    {
      key: "resource",
      header: "Resource",
      render: (l) => (
        <span className="font-mono text-xs text-[#334155]">
          {l.resource_type}: {l.resource_id}
        </span>
      ),
    },
  ];

  return (
    <SuperAdminShell
      title="Security & Clinical Audit Logs"
      subtitle="Immutable audit trail of role updates, medical record reads, appointments, and system settings."
    >
      <div className="space-y-5">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap gap-3">
          <input
            placeholder="Filter by action (e.g., USER_ROLE_UPDATED)"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs w-64 font-mono"
          />
          <input
            placeholder="Resource type (e.g., appointment, user)"
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs w-56"
          />
        </div>

        {logsQuery.isError ? (
          <ErrorState
            message={
              logsQuery.error instanceof ApiClientError
                ? logsQuery.error.message
                : "Failed to load audit logs."
            }
            statusCode={logsQuery.error instanceof ApiClientError ? logsQuery.error.status : undefined}
            onRetry={() => void logsQuery.refetch()}
          />
        ) : (
          <DataTable
            rows={logsQuery.data?.data ?? []}
            columns={columns}
            rowKey={(r) => r.id}
            loading={logsQuery.isLoading}
            meta={logsQuery.data?.meta}
            onPageChange={setPage}
            emptyTitle="No audit events recorded"
            emptyDescription="Auditable actions performed across the platform will be logged here."
          />
        )}
      </div>
    </SuperAdminShell>
  );
}
