"use client";

import React, { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { AuthUserProfile, UserRole } from "@/types/api";

const ROLES: UserRole[] = ["PATIENT", "DOCTOR", "ADMIN", "SUPER_ADMIN"];

export default function SuperAdminUsersPage() {
  const { profile: currentUser, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ["superadmin", "users", currentUser?.id, roleFilter, statusFilter, debouncedSearch, page],
    enabled: Boolean(currentUser?.id),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      executeAuthenticated(async (token) =>
        healthcareApi.listUsers(token, {
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          search: debouncedSearch.trim() || undefined,
          page,
        })
      ),
  });

  const handleRoleChange = async (user: AuthUserProfile, nextRole: string) => {
    setActionError("");
    setBusyId(user.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      await healthcareApi.updateUserRole(token, user.id, nextRole);
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to update role.");
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusToggle = async (user: AuthUserProfile) => {
    setActionError("");
    setBusyId(user.id);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
      await healthcareApi.updateUserStatus(token, user.id, nextStatus);
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnDef<AuthUserProfile>[] = [
    {
      key: "user",
      header: "User Account",
      render: (u) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{u.name}</p>
          <p className="text-xs text-[#64748B]">{u.email}</p>
        </div>
      ),
    },
    {
      key: "clerk",
      header: "Clerk ID",
      render: (u) => <span className="font-mono text-xs text-[#64748B]">{u.clerk_user_id}</span>,
    },
    {
      key: "role",
      header: "Assigned Role",
      render: (u) => (
        <select
          aria-label={`Role for ${u.name}`}
          disabled={busyId === u.id || u.id === currentUser?.id}
          value={u.role}
          onChange={(e) => void handleRoleChange(u, e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs font-semibold text-[#0F1F2E]"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (u) => <StatusBadge status={u.status} patientFriendly={false} />,
    },
    {
      key: "actions",
      header: "Access",
      render: (u) =>
        u.id === currentUser?.id ? (
          <span className="text-xs text-[#64748B]">Current session</span>
        ) : (
          <button
            type="button"
            disabled={busyId === u.id}
            onClick={() => void handleStatusToggle(u)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              u.status === "ACTIVE"
                ? "border border-red-200 bg-red-50 text-[#B91C1C]"
                : "bg-emerald-600 text-white"
            }`}
          >
            {u.status === "ACTIVE" ? "Suspend" : "Activate"}
          </button>
        ),
    },
  ];

  return (
    <SuperAdminShell
      title="User Management"
      subtitle="Control platform-wide user accounts, role assignments, and active suspension states."
    >
      <div className="space-y-5">
        {actionError && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
            {actionError}
          </div>
        )}

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs font-semibold"
            >
              <option value="">All Roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="search"
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-xs w-64"
            />
          </div>
        </div>

        {usersQuery.isError ? (
          <ErrorState
            message={
              usersQuery.error instanceof ApiClientError
                ? usersQuery.error.message
                : "Failed to load users."
            }
            statusCode={usersQuery.error instanceof ApiClientError ? usersQuery.error.status : undefined}
            onRetry={() => void usersQuery.refetch()}
          />
        ) : (
          <DataTable
            rows={usersQuery.data?.data ?? []}
            columns={columns}
            rowKey={(r) => r.id}
            loading={usersQuery.isLoading}
            meta={usersQuery.data?.meta}
            onPageChange={setPage}
            emptyTitle="No user accounts found"
            emptyDescription="Users will appear once synced via Clerk authentication or provisioned."
          />
        )}
      </div>
    </SuperAdminShell>
  );
}
