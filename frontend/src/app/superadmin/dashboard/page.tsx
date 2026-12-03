"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, Calendar, ShieldCheck, Stethoscope, Users } from "lucide-react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import { StatCard } from "@/components/ui/StatCard";
import { TrendChart, type TrendPoint } from "@/components/ui/TrendChart";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment, AuditLogEntry } from "@/types/api";

export default function SuperAdminDashboardPage() {
  const { profile, executeAuthenticated } = useAuthSession();

  const dashQuery = useQuery({
    queryKey: ["dashboard", "super-admin", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getSuperAdminDashboard(token);
        return res.data;
      }),
  });

  const payload = dashQuery.data as
    | {
        metrics?: Record<string, number>;
        appointment_trends?: TrendPoint[];
        recent_appointments?: Appointment[];
        recent_activity?: AuditLogEntry[];
      }
    | undefined;

  const m = payload?.metrics ?? {};

  return (
    <SuperAdminShell
      title="Platform Governance Overview"
      subtitle="System-wide accounts, clinical operations, analytics, and audit telemetry."
    >
      {dashQuery.isLoading ? (
        <SkeletonRows count={5} />
      ) : dashQuery.isError ? (
        <ErrorState
          message={
            dashQuery.error instanceof ApiClientError
              ? dashQuery.error.message
              : "Failed to load Super Admin dashboard."
          }
          statusCode={dashQuery.error instanceof ApiClientError ? dashQuery.error.status : undefined}
          onRetry={() => void dashQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Platform Users" value={m.total_users ?? 0} icon={ShieldCheck} tone="primary" />
            <StatCard label="Registered Patients" value={m.total_patients ?? 0} icon={Users} tone="teal" />
            <StatCard label="Active Doctors" value={m.total_doctors ?? 0} icon={Stethoscope} tone="sky" />
            <StatCard
              label="Pending Appointments"
              value={m.pending_appointments ?? 0}
              supporting={`${m.total_appointments ?? 0} total`}
              icon={Calendar}
              tone="warning"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">14-Day Appointment Volume</h2>
                <Link href="/superadmin/reports" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  Full Reports &rarr;
                </Link>
              </div>
              <TrendChart data={payload?.appointment_trends ?? []} />
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#0F1F2E]">Governance Quick Actions</h2>
              <div className="space-y-2.5 text-sm">
                <Link
                  href="/superadmin/admins"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Provision Administrator</span>
                  <ShieldCheck className="w-4 h-4 text-[#1B56DB]" />
                </Link>
                <Link
                  href="/superadmin/users"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Manage User Roles</span>
                  <Users className="w-4 h-4 text-[#0D9488]" />
                </Link>
                <Link
                  href="/superadmin/departments"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">
                    Departments ({m.total_departments ?? 0})
                  </span>
                  <Building2 className="w-4 h-4 text-[#64748B]" />
                </Link>
                <Link
                  href="/superadmin/audit-logs"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Inspect Audit Trail</span>
                  <Calendar className="w-4 h-4 text-[#64748B]" />
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Recent Appointments</h2>
                <Link href="/superadmin/appointments" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  Manage All &rarr;
                </Link>
              </div>
              {(payload?.recent_appointments?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#64748B]">No appointments recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.recent_appointments?.map((appt) => (
                    <div key={appt.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F1F2E] truncate">
                          {appt.patient_name || appt.patient_id} &bull; {appt.doctor_name || appt.doctor_id}
                        </p>
                        <p className="text-xs text-[#64748B] font-mono">
                          {appt.appointment_reference} &bull; {appt.date} {appt.start_time}
                        </p>
                      </div>
                      <StatusBadge status={appt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Recent Audit Events</h2>
                <Link href="/superadmin/audit-logs" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  View Logs &rarr;
                </Link>
              </div>
              {(payload?.recent_activity?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#64748B]">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.recent_activity?.map((entry) => (
                    <div key={entry.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-[#0F1F2E]">{entry.action}</p>
                        <p className="text-[#64748B] truncate">
                          {entry.resource_type} &bull; {entry.actor_role || "SYSTEM"}
                        </p>
                      </div>
                      <span className="text-[#64748B] shrink-0">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </SuperAdminShell>
  );
}
