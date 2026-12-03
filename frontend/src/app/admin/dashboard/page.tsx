"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Calendar, CheckCircle2, Clock, Stethoscope, Users } from "lucide-react";
import AdminShell from "@/components/layout/AdminShell";
import { StatCard } from "@/components/ui/StatCard";
import { TrendChart, type TrendPoint } from "@/components/ui/TrendChart";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment } from "@/types/api";

export default function AdminDashboardPage() {
  const { profile, executeAuthenticated } = useAuthSession();

  const dashQuery = useQuery({
    queryKey: ["dashboard", "admin", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getAdminDashboard(token);
        return res.data;
      }),
  });

  const payload = dashQuery.data as
    | {
        metrics?: Record<string, number>;
        todays_schedule?: Appointment[];
        pending_requests?: Appointment[];
        appointment_trends?: TrendPoint[];
      }
    | undefined;

  const m = payload?.metrics ?? {};

  return (
    <AdminShell
      title="Hospital Operations Overview"
      subtitle="Today's appointment flow, pending confirmations, doctors, and department activity."
    >
      {dashQuery.isLoading ? (
        <SkeletonRows count={5} />
      ) : dashQuery.isError ? (
        <ErrorState
          message={
            dashQuery.error instanceof ApiClientError
              ? dashQuery.error.message
              : "Failed to load Admin dashboard."
          }
          statusCode={dashQuery.error instanceof ApiClientError ? dashQuery.error.status : undefined}
          onRetry={() => void dashQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Today's Appointments" value={m.todays_appointments ?? 0} icon={Calendar} tone="primary" />
            <StatCard label="Pending Confirmations" value={m.pending_requests ?? 0} icon={Clock} tone="warning" />
            <StatCard label="Active Doctors" value={m.total_doctors ?? 0} icon={Stethoscope} tone="teal" />
            <StatCard label="Registered Patients" value={m.total_patients ?? 0} icon={Users} tone="sky" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">14-Day Appointment Trend</h2>
                <Link href="/admin/reports" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  View Reports &rarr;
                </Link>
              </div>
              <TrendChart data={payload?.appointment_trends ?? []} />
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Pending Requests</h2>
                <Link href="/admin/appointments" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  Manage &rarr;
                </Link>
              </div>
              {(payload?.pending_requests?.length ?? 0) === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B] space-y-2">
                  <CheckCircle2 className="w-6 h-6 text-[#0D9488] mx-auto" />
                  <p>No pending appointment requests right now.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.pending_requests?.map((appt) => (
                    <div key={appt.id} className="py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F1F2E] truncate">
                          {appt.patient_name || appt.patient_id}
                        </p>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          {appt.date} {appt.start_time} &bull; {appt.doctor_name || appt.doctor_id}
                        </p>
                      </div>
                      <StatusBadge status={appt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F1F2E]">Today&apos;s Scheduled Visits</h2>
            {(payload?.todays_schedule?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#64748B]">No appointments scheduled for today.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {payload?.todays_schedule?.map((appt) => (
                  <div key={appt.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F1F2E]">
                        {appt.patient_name || appt.patient_id} with {appt.doctor_name || appt.doctor_id}
                      </p>
                      <p className="text-xs text-[#64748B] font-mono">
                        {appt.appointment_reference} &bull; {appt.start_time} &ndash; {appt.end_time}
                      </p>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
