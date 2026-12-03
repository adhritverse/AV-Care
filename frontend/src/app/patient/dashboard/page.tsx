"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Calendar, CalendarPlus, CheckCircle2, Clock, FileText } from "lucide-react";
import PatientPortalShell from "@/components/layout/PatientPortalShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment } from "@/types/api";

export default function PatientDashboardPage() {
  const { profile, executeAuthenticated } = useAuthSession();

  const dashQuery = useQuery({
    queryKey: ["dashboard", "patient", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getPatientDashboard(token);
        return res.data;
      }),
  });

  const payload = dashQuery.data as
    | {
        metrics?: Record<string, number>;
        next_appointment?: Appointment | null;
        recent_appointments?: Appointment[];
      }
    | undefined;

  const m = payload?.metrics ?? {};

  return (
    <PatientPortalShell
      title={`Welcome, ${profile?.name || "Patient"}`}
      subtitle="View your scheduled consultations, preparation reminders, and verified medical records."
    >
      {dashQuery.isLoading ? (
        <SkeletonRows count={5} />
      ) : dashQuery.isError ? (
        <ErrorState
          message={
            dashQuery.error instanceof ApiClientError
              ? dashQuery.error.message
              : "Could not load your patient dashboard."
          }
          onRetry={() => void dashQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Upcoming Visits" value={m.upcoming ?? 0} icon={Calendar} tone="primary" />
            <StatCard
              label="Pending Confirmation"
              value={m.pending ?? 0}
              supporting="Reviewed by your doctor"
              icon={Clock}
              tone="warning"
            />
            <StatCard label="Completed Visits" value={m.completed ?? 0} icon={CheckCircle2} tone="teal" />
            <StatCard label="Unread Updates" value={m.unread_notifications ?? 0} icon={Bell} tone="sky" />
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {payload?.next_appointment ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                    Next Scheduled Visit
                  </span>
                  <StatusBadge status={payload.next_appointment.status} />
                </div>
                <p className="text-lg font-bold text-[#0F1F2E]">
                  {payload.next_appointment.doctor_name || payload.next_appointment.doctor_id} &bull;{" "}
                  {payload.next_appointment.department_name || payload.next_appointment.department_id}
                </p>
                <p className="text-sm text-[#334155] font-mono">
                  {payload.next_appointment.date} at {payload.next_appointment.start_time} &bull; Ref:{" "}
                  {payload.next_appointment.appointment_reference}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-base font-bold text-[#0F1F2E]">No Upcoming Consultations</p>
                <p className="text-sm text-[#64748B]">
                  Schedule an appointment with any active department specialist in a few steps.
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 shrink-0">
              {payload?.next_appointment && (
                <Link
                  href={`/patient/appointments/${payload.next_appointment.id}`}
                  className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#0F1F2E] hover:bg-[#F7F9FB]"
                >
                  View Details
                </Link>
              )}
              <Link
                href="/appointments/book"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-xs font-semibold"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Book Appointment</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Recent Appointments</h2>
                <Link
                  href="/patient/appointments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56DB] hover:underline"
                >
                  <span>All Visits</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {(payload?.recent_appointments?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No appointment history yet"
                  description="Once you book your first consultation, its status and schedule timeline will appear here."
                />
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.recent_appointments?.map((appt) => (
                    <Link
                      key={appt.id}
                      href={`/patient/appointments/${appt.id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-[#F7F9FB] px-2 -mx-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F1F2E] truncate">
                          {appt.doctor_name || appt.doctor_id}
                        </p>
                        <p className="text-xs text-[#64748B] font-mono">
                          {appt.appointment_reference} &bull; {appt.date} {appt.start_time}
                        </p>
                      </div>
                      <StatusBadge status={appt.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#0F1F2E]">Patient Resources</h2>
              <div className="space-y-2.5 text-sm">
                <Link
                  href="/patient/medical-records"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Medical Records & Prescriptions</span>
                  <FileText className="w-4 h-4 text-[#0D9488]" />
                </Link>
                <Link
                  href="/patient/profile"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Emergency Contact & Profile</span>
                  <ArrowRight className="w-4 h-4 text-[#64748B]" />
                </Link>
                <Link
                  href="/departments"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] hover:border-[#1B56DB]"
                >
                  <span className="font-semibold text-[#0F1F2E]">Explore Medical Departments</span>
                  <ArrowRight className="w-4 h-4 text-[#64748B]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </PatientPortalShell>
  );
}
