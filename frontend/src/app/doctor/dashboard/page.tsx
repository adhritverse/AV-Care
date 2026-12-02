"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Calendar, CheckCircle2, Clock, FileText, Users, XCircle } from "lucide-react";
import DoctorShell from "@/components/layout/DoctorShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { Appointment, Doctor } from "@/types/api";

export default function DoctorDashboardPage() {
  const { profile, getFreshToken } = useAuthSession();

  const dashQuery = useQuery({
    queryKey: ["dashboard", "doctor", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const res = await healthcareApi.getDoctorDashboard(token);
      return res.data;
    },
  });

  const payload = dashQuery.data as
    | {
      metrics?: Record<string, number>;
      doctor_profile?: Doctor | null;
      todays_schedule?: Appointment[];
      upcoming_list?: Appointment[];
      pending_requests?: Appointment[];
      completed_list?: Appointment[];
      cancelled_list?: Appointment[];
    }
    | undefined;

  const m = payload?.metrics ?? {};
  const docProfile = payload?.doctor_profile;

  return (
    <DoctorShell
      title={`Welcome, ${docProfile?.name || profile?.name || "Doctor"}`}
      subtitle={
        docProfile
          ? `${docProfile.specialization} • ${docProfile.department_name || "Clinical Portal"} • ${docProfile.doctor_code}`
          : "Your daily consultation schedule, assigned patients, and clinical workflow."
      }
    >
      {!profile?.doctor_id && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Your account has the <strong>DOCTOR</strong> role, but no Doctor directory profile ID is
          linked yet. Ask a Hospital Administrator to link your account on the Doctors roster.
        </div>
      )}

      {dashQuery.isLoading ? (
        <SkeletonRows count={5} />
      ) : dashQuery.isError ? (
        <ErrorState
          message={
            dashQuery.error instanceof ApiClientError
              ? dashQuery.error.message
              : "Failed to load clinical dashboard."
          }
          onRetry={() => void dashQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Today's Visits" value={m.todays_appointments ?? 0} icon={Calendar} tone="primary" />
            <StatCard label="Upcoming Confirmed" value={m.upcoming_appointments ?? 0} icon={Clock} tone="teal" />
            <StatCard label="Pending Requests" value={m.pending_appointments ?? 0} icon={Clock} tone="warning" />
            <StatCard label="Completed Visits" value={m.completed_appointments ?? 0} icon={CheckCircle2} tone="sky" />
            <StatCard
              label="Assigned Patients"
              value={m.assigned_patients ?? 0}
              supporting={`${m.cancelled_appointments ?? 0} cancelled`}
              icon={Users}
              tone="neutral"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Today&apos;s Appointments</h2>
                <Link href="/doctor/appointments" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  Manage Visits &rarr;
                </Link>
              </div>
              {(payload?.todays_schedule?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No visits scheduled today"
                  description="Confirmed patient consultations for today will appear here."
                />
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.todays_schedule?.map((appt) => (
                    <div key={appt.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/doctor/patients/${appt.patient_id}`}
                          className="text-sm font-semibold text-[#0F1F2E] hover:text-[#1B56DB] truncate block"
                        >
                          {appt.patient_name || appt.patient_id}
                        </Link>
                        <p className="text-xs text-[#64748B] font-mono">
                          {appt.start_time} &ndash; {appt.end_time} &bull; {appt.appointment_reference}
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
                <h2 className="text-base font-bold text-[#0F1F2E]">Upcoming Appointments</h2>
                <Link href="/doctor/schedule" className="text-xs font-semibold text-[#0D9488] hover:underline">
                  Consultation Hours &rarr;
                </Link>
              </div>
              {(payload?.upcoming_list?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No upcoming confirmed visits"
                  description="Approved patient appointments scheduled for upcoming dates will appear here."
                />
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.upcoming_list?.map((appt) => (
                    <div key={appt.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/doctor/patients/${appt.patient_id}`}
                          className="text-sm font-semibold text-[#0F1F2E] hover:text-[#1B56DB] truncate block"
                        >
                          {appt.patient_name || appt.patient_id}
                        </Link>
                        <p className="text-xs text-[#64748B]">
                          {appt.date} at {appt.start_time} &bull; {appt.reason}
                        </p>
                      </div>
                      <StatusBadge status={appt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F1F2E]">Pending Requests</h2>
                <Link href="/doctor/appointments" className="text-xs font-semibold text-[#1B56DB] hover:underline">
                  Queue &rarr;
                </Link>
              </div>
              {(payload?.pending_requests?.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B] py-4">No pending requests awaiting confirmation.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.pending_requests?.map((appt) => (
                    <div key={appt.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F1F2E] truncate">
                          {appt.patient_name || appt.patient_id}
                        </p>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          {appt.date} {appt.start_time} &bull; {appt.appointment_reference}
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
                <h2 className="text-base font-bold text-[#0F1F2E]">Completed Appointments</h2>
                <Link href="/doctor/medical-records" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:underline">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Records</span>
                </Link>
              </div>
              {(payload?.completed_list?.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B] py-4">Completed consultations will appear here.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.completed_list?.map((appt) => (
                    <div key={appt.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/doctor/patients/${appt.patient_id}`}
                          className="text-xs font-semibold text-[#0F1F2E] hover:text-[#1B56DB] truncate block"
                        >
                          {appt.patient_name || appt.patient_id}
                        </Link>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          {appt.date} {appt.start_time}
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
                <h2 className="text-base font-bold text-[#0F1F2E]">Cancelled Visits</h2>
                <XCircle className="w-4 h-4 text-[#64748B]" />
              </div>
              {(payload?.cancelled_list?.length ?? 0) === 0 ? (
                <p className="text-xs text-[#64748B] py-4">No cancelled or declined visits recorded.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {payload?.cancelled_list?.map((appt) => (
                    <div key={appt.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F1F2E] truncate">
                          {appt.patient_name || appt.patient_id}
                        </p>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          {appt.date} {appt.start_time} &bull; {appt.appointment_reference}
                        </p>
                      </div>
                      <StatusBadge status={appt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DoctorShell>
  );
}
