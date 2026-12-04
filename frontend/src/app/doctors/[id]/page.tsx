"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clock, GraduationCap, Stethoscope } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { healthcareApi } from "@/services/healthcareApi";
import { ApiClientError } from "@/services/apiClient";

export default function DoctorDetailPage() {
  const params = useParams<{ id: string }>();
  const idOrSlug = params?.id || "";
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);

  const doctorQuery = useQuery({
    queryKey: ["public", "doctor", idOrSlug],
    enabled: Boolean(idOrSlug),
    queryFn: async () => {
      const res = await healthcareApi.getDoctor(idOrSlug);
      return res.data;
    },
  });

  const availQuery = useQuery({
    queryKey: ["public", "doctor-availability", idOrSlug, selectedDate],
    enabled: Boolean(doctorQuery.data?.id && selectedDate),
    queryFn: async () => {
      const res = await healthcareApi.getDoctorAvailability(
        doctorQuery.data?.id || idOrSlug,
        selectedDate
      );
      return res.data;
    },
  });

  const doctor = doctorQuery.data;
  const openSlots = availQuery.data?.available_slots ?? [];

  return (
    <PublicPageLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <Link
          href="/doctors"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1B56DB]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Specialists</span>
        </Link>

        {doctorQuery.isLoading ? (
          <SkeletonRows count={4} />
        ) : doctorQuery.isError || !doctor ? (
          <ErrorState
            message={
              doctorQuery.error instanceof ApiClientError
                ? doctorQuery.error.message
                : "Doctor profile not found."
            }
            onRetry={() => void doctorQuery.refetch()}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#F0FDFA] text-[#0D9488] border border-[#E2E8F0] overflow-hidden flex items-center justify-center shrink-0">
                  {doctor.image ? (
                    <img
                      src={doctor.image}
                      alt={doctor.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Stethoscope className="w-7 h-7" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                    {doctor.department_name || doctor.department_id}
                  </p>
                  <h1 className="text-2xl font-bold text-[#0F1F2E] mt-1">{doctor.name}</h1>
                  <p className="text-sm font-medium text-[#1B56DB] mt-0.5">{doctor.specialization}</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0] text-xs text-[#334155]">
                <p className="flex items-start gap-2">
                  <GraduationCap className="w-4 h-4 text-[#1B56DB] shrink-0 mt-0.5" />
                  <span>{doctor.qualification}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#1B56DB] shrink-0" />
                  <span>{doctor.experience} clinical experience</span>
                </p>
              </div>

              {doctor.biography && (
                <p className="text-sm text-[#334155] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                  {doctor.biography}
                </p>
              )}

              <Link
                href={`/appointments/book?doctor=${doctor.slug || doctor.id}`}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold"
              >
                <span>Schedule Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </aside>

            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0F1F2E]">Available Consultation Slots</h2>
                  <p className="text-xs text-[#64748B]">
                    Live availability from physician clinic schedule.
                  </p>
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />
              </div>

              {availQuery.isLoading ? (
                <p className="text-sm text-[#64748B]">Loading available slots...</p>
              ) : openSlots.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  No open consultation slots found on {selectedDate}. Try another clinic day.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {openSlots.map((slot) => (
                    <Link
                      key={slot.start_time}
                      href={`/appointments/book?doctor=${doctor.slug || doctor.id}`}
                      className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] hover:border-[#1B56DB] text-xs font-mono font-semibold text-[#0F1F2E] text-center"
                    >
                      {slot.start_time} – {slot.end_time}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PublicPageLayout>
  );
}
