"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import { HEALTH_PACKAGES } from "@/constants/hospitalData";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Appointment } from "@/types/api";

const STEP_LABELS = [
  "Department",
  "Doctor",
  "Date",
  "Time Slot",
  "Patient Details",
  "Visit Reason",
  "Review",
];

function getUpcomingDateChoices(days = 14) {
  const list: { iso: string; dayLabel: string; dateLabel: string }[] = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = d.toISOString().split("T")[0];
    list.push({
      iso,
      dayLabel: i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }),
      dateLabel: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    });
  }
  return list;
}

export default function SevenStepBookingFlow() {
  const searchParams = useSearchParams();
  const initialDeptParam = searchParams.get("department") || "";
  const initialDoctorParam = searchParams.get("doctor") || "";
  const initialPackageParam = searchParams.get("package") || "";

  const { profile, getFreshToken } = useAuthSession();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [selectedDate, setSelectedDate] = useState(getUpcomingDateChoices(14)[0].iso);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [packageName, setPackageName] = useState(initialPackageParam);
  const [bookingPhase, setBookingPhase] = useState<
    "idle" | "submitting" | "verifying" | "unconfirmed" | "failed"
  >("idle");
  const [submitError, setSubmitError] = useState("");
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);
  const createRequestKey = () =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const [bookingRequestKey, setBookingRequestKey] = useState<string>(() => createRequestKey());

  const resetAttemptKey = () => {
    setBookingRequestKey(createRequestKey());
    setBookingPhase("idle");
    setSubmitError("");
  };

  const departmentsQuery = useQuery({
    queryKey: ["public", "departments"],
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ACTIVE", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const doctorsQuery = useQuery({
    queryKey: ["public", "doctors"],
    queryFn: async () => {
      const res = await healthcareApi.listDoctors({ status: "ACTIVE", page: 1, page_size: 100 });
      return res.data;
    },
  });

  useEffect(() => {
    if (initialDoctorParam && doctorsQuery.data) {
      const match = doctorsQuery.data.find(
        (d) => d.id === initialDoctorParam || d.slug === initialDoctorParam
      );
      if (match) {
        setDoctorId(match.id);
        setDepartmentId(match.department_id);
        setStep(3);
      }
    } else if (initialDeptParam && departmentsQuery.data) {
      const match = departmentsQuery.data.find(
        (d) => d.id === initialDeptParam || d.slug === initialDeptParam
      );
      if (match) {
        setDepartmentId(match.id);
        setStep(2);
      }
    }
  }, [initialDoctorParam, initialDeptParam, doctorsQuery.data, departmentsQuery.data]);

  const availabilityQuery = useQuery({
    queryKey: ["public", "availability", doctorId, selectedDate],
    enabled: Boolean(doctorId && selectedDate),
    queryFn: async () => {
      const res = await healthcareApi.getDoctorAvailability(doctorId, selectedDate);
      return res.data;
    },
  });

  const departments = departmentsQuery.data ?? [];
  const allDoctors = doctorsQuery.data ?? [];
  const departmentDoctors = departmentId
    ? allDoctors.filter((d) => d.department_id === departmentId)
    : allDoctors;

  const selectedDept = departments.find((d) => d.id === departmentId);
  const selectedDoc = allDoctors.find((d) => d.id === doctorId);
  const dateChoices = getUpcomingDateChoices(14);
  const availableSlots = availabilityQuery.data?.available_slots ?? [];

  const canProceed = () => {
    if (step === 1) return Boolean(departmentId);
    if (step === 2) return Boolean(doctorId);
    if (step === 3) return Boolean(selectedDate);
    if (step === 4) return Boolean(selectedSlot);
    if (step === 5) return Boolean(profile?.name);
    if (step === 6) return reason.trim().length >= 3;
    return true;
  };

  const verifyPersistedBooking = async (key: string) => {
    setBookingPhase("verifying");
    setSubmitError("");
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Please sign in again to verify booking status.");
      let res = await healthcareApi.lookupAppointmentByIdempotencyKey(token, key);
      if (!res.data.found) {
        await new Promise((r) => setTimeout(r, 600));
        res = await healthcareApi.lookupAppointmentByIdempotencyKey(token, key);
      }
      if (res.data.found && res.data.appointment) {
        setConfirmedAppointment(res.data.appointment);
        setBookingPhase("idle");
        void queryClient.invalidateQueries({ queryKey: ["patient"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        return;
      }
      setBookingPhase("failed");
      setSubmitError(
        "The server confirmed that your previous request did not create an appointment. You may safely retry."
      );
    } catch {
      setBookingPhase("unconfirmed");
      setSubmitError(
        "Booking status is still unconfirmed due to a connection delay. Check status below before attempting another booking."
      );
    }
  };

  const handleConfirm = async () => {
    if (bookingPhase === "submitting" || bookingPhase === "verifying") return;
    setSubmitError("");
    setBookingPhase("submitting");
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Please sign in again to complete your booking.");
      const res = await healthcareApi.bookAppointment(
        token,
        {
          department_id: departmentId,
          doctor_id: doctorId,
          date: selectedDate,
          start_time: selectedSlot,
          reason: reason.trim(),
          notes: notes.trim() || undefined,
          package_name: packageName || undefined,
        },
        { idempotencyKey: bookingRequestKey }
      );
      setConfirmedAppointment(res.data);
      setBookingPhase("idle");
      void queryClient.invalidateQueries({ queryKey: ["patient"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      const isTimeoutOrNetwork =
        (err instanceof ApiClientError && (err.status === 408 || err.code === "REQUEST_TIMEOUT")) ||
        !(err instanceof ApiClientError);
      if (isTimeoutOrNetwork) {
        await verifyPersistedBooking(bookingRequestKey);
        return;
      }
      if (err instanceof ApiClientError && err.status === 409) {
        void availabilityQuery.refetch();
      }
      setBookingPhase("failed");
      setSubmitError(err instanceof ApiClientError ? err.message : "Could not book appointment.");
    }
  };

  if (confirmedAppointment) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-10 max-w-2xl mx-auto space-y-6">
        <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-[#F7F9FB] border border-[#E2E8F0] text-[#0F1F2E]">
              {confirmedAppointment.appointment_reference}
            </span>
            <StatusBadge status={confirmedAppointment.status} />
          </div>
          <h2 className="text-2xl font-bold text-[#0F1F2E]">Appointment Request Submitted</h2>
          <p className="text-sm text-[#64748B]">
            Your time slot has been atomically reserved. Your assigned specialist (
            <strong className="text-[#0F1F2E]">{selectedDoc?.name || confirmedAppointment.doctor_name || "your doctor"}</strong>)
            or the hospital care desk will review and confirm your appointment shortly.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] text-sm">
          <div>
            <p className="text-xs text-[#64748B]">Doctor</p>
            <p className="font-semibold text-[#0F1F2E]">{selectedDoc?.name || confirmedAppointment.doctor_id}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Department</p>
            <p className="font-semibold text-[#0F1F2E]">{selectedDept?.name || confirmedAppointment.department_id}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Date & Time</p>
            <p className="font-mono font-semibold text-[#0F1F2E]">
              {confirmedAppointment.date} &bull; {confirmedAppointment.start_time}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Reason</p>
            <p className="text-[#0F1F2E]">{confirmedAppointment.reason}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`/patient/appointments/${confirmedAppointment.id}`}
            className="px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold hover:bg-[#1646B5]"
          >
            View Appointment
          </Link>
          <Link
            href="/patient/appointments"
            className="px-5 py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#0F1F2E] hover:bg-[#F7F9FB]"
          >
            All My Appointments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5">
        {/* Compact mobile stepper */}
        <div className="sm:hidden space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0F1F2E]">
              Step {step} of {STEP_LABELS.length}: {STEP_LABELS[step - 1]}
            </span>
            <span className="text-[#64748B] font-medium">
              {Math.round((step / STEP_LABELS.length) * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#F7F9FB] rounded-full overflow-hidden border border-[#E2E8F0]">
            <div
              className="h-full bg-[#1B56DB] transition-all duration-300"
              style={{ width: `${(step / STEP_LABELS.length) * 100}%` }}
            />
          </div>
        </div>
        {/* Desktop / tablet stepper */}
        <div className="hidden sm:block overflow-x-auto">
          <div className="flex items-center justify-between min-w-[600px] gap-2">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const done = step > num;
            const current = step === num;
            return (
              <div key={label} className="flex items-center gap-2 flex-1">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    done
                      ? "bg-[#0D9488] text-white"
                      : current
                      ? "bg-[#1B56DB] text-white"
                      : "bg-[#F7F9FB] border border-[#E2E8F0] text-[#64748B]"
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : num}
                </div>
                <span
                  className={`text-xs whitespace-nowrap ${
                    current ? "font-bold text-[#0F1F2E]" : "text-[#64748B]"
                  }`}
                >
                  {label}
                </span>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-6">
        {bookingPhase === "verifying" && (
          <div className="p-3.5 rounded-xl bg-[#EFF4FF] border border-blue-200 text-xs text-[#1B56DB] font-medium">
            Verifying booking status with AV Care server... Please do not submit again yet.
          </div>
        )}
        {bookingPhase === "unconfirmed" && (
          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-200 text-xs text-[#B45309] space-y-2.5">
            <p className="font-semibold">{submitError}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void verifyPersistedBooking(bookingRequestKey)}
                className="px-3 py-1.5 rounded-lg bg-[#B45309] text-white font-semibold cursor-pointer"
              >
                Check Booking Status
              </button>
              <Link
                href="/patient/appointments"
                className="px-3 py-1.5 rounded-lg border border-amber-300 text-[#92400E] font-semibold"
              >
                View My Appointments
              </Link>
            </div>
          </div>
        )}
        {bookingPhase === "failed" && submitError && (
          <p className="p-3.5 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
            {submitError}
          </p>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">1. Choose a Clinical Department</h2>
            {departmentsQuery.isLoading ? (
              <p className="text-sm text-[#64748B]">Loading active departments...</p>
            ) : departments.length === 0 ? (
              <p className="text-sm text-[#64748B]">No active departments are currently published.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {departments.map((dept) => {
                  const selected = departmentId === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => {
                        setDepartmentId(dept.id);
                        setDoctorId("");
                        setSelectedSlot("");
                      }}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? "border-[#1B56DB] bg-[#EFF4FF]/60"
                          : "border-[#E2E8F0] hover:border-[#1B56DB]/50"
                      }`}
                    >
                      <p className="font-bold text-sm text-[#0F1F2E]">{dept.name}</p>
                      <p className="text-xs text-[#64748B] mt-1 line-clamp-2">{dept.description}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">
              2. Choose Your Specialist ({selectedDept?.name || "Selected Department"})
            </h2>
            {departmentDoctors.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No active doctors are listed in this department yet. Choose another department.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {departmentDoctors.map((doc) => {
                  const selected = doctorId === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        setDoctorId(doc.id);
                        setSelectedSlot("");
                      }}
                      className={`text-left p-4 rounded-xl border flex items-start gap-3 cursor-pointer ${
                        selected
                          ? "border-[#1B56DB] bg-[#EFF4FF]/60"
                          : "border-[#E2E8F0] hover:border-[#1B56DB]/50"
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0F1F2E]">{doc.name}</p>
                        <p className="text-xs text-[#1B56DB]">{doc.specialization}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {doc.qualification} &bull; {doc.experience}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">3. Pick an Appointment Date</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {dateChoices.map((d) => {
                const selected = selectedDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setSelectedSlot("");
                    }}
                    className={`p-3 rounded-xl border text-center cursor-pointer ${
                      selected
                        ? "border-[#1B56DB] bg-[#1B56DB] text-white"
                        : "border-[#E2E8F0] hover:border-[#1B56DB]/50"
                    }`}
                  >
                    <p className={`text-xs ${selected ? "text-blue-100" : "text-[#64748B]"}`}>
                      {d.dayLabel}
                    </p>
                    <p className="text-sm font-bold mt-0.5">{d.dateLabel}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">
              4. Choose an Open Time Slot ({selectedDate})
            </h2>
            {availabilityQuery.isLoading ? (
              <p className="text-sm text-[#64748B]">Checking live schedule availability...</p>
            ) : availabilityQuery.isError ? (
              <p className="text-sm text-[#B91C1C]">
                Could not retrieve availability for {selectedDoc?.name} on {selectedDate}.
              </p>
            ) : availableSlots.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No open slots are available for {selectedDoc?.name} on {selectedDate}. Please pick
                another date.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {availableSlots.map((slot) => {
                  const selected = selectedSlot === slot.start_time;
                  return (
                    <button
                      key={slot.start_time}
                      type="button"
                      onClick={() => setSelectedSlot(slot.start_time)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        selected
                          ? "border-[#1B56DB] bg-[#1B56DB] text-white"
                          : "border-[#E2E8F0] bg-[#F7F9FB] text-[#0F1F2E] hover:border-[#1B56DB]"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slot.start_time}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">5. Patient Identity & Optional Package</h2>
            <div className="p-4 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#64748B]">Authenticated Patient Account</p>
                <p className="font-bold text-[#0F1F2E]">{profile?.name}</p>
                <p className="text-xs text-[#64748B]">{profile?.email}</p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Phone</p>
                <p className="text-[#0F1F2E]">{profile?.phone || "Update anytime in Profile"}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Preventive Package (Optional)
              </label>
              <select
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              >
                <option value="">Standard Specialist Consultation</option>
                {HEALTH_PACKAGES.map((pkg) => (
                  <option key={pkg.slug} value={pkg.name}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">6. Reason for Visit & Clinical Notes</h2>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Primary Reason / Symptoms *
              </label>
              <textarea
                required
                rows={3}
                placeholder="Briefly describe the reason for this consultation..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Additional Preparation Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Existing prescriptions, allergies, or diagnostic reports..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0F1F2E]">7. Review & Submit Booking</h2>
            <div className="p-5 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Department</span>
                <span className="font-semibold text-[#0F1F2E]">{selectedDept?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Specialist</span>
                <span className="font-semibold text-[#0F1F2E]">{selectedDoc?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Date & Time</span>
                <span className="font-mono font-semibold text-[#0F1F2E]">
                  {selectedDate} at {selectedSlot}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Reason</span>
                <span className="text-[#0F1F2E]">{reason}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#0D9488]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Your slot will be reserved immediately upon submission.</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0]">
          <button
            type="button"
            disabled={step === 1 || bookingPhase === "submitting" || bookingPhase === "verifying"}
            onClick={() => {
              resetAttemptKey();
              setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#334155] disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {step < 7 ? (
            <button
              type="button"
              disabled={!canProceed()}
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={
                bookingPhase === "submitting" ||
                bookingPhase === "verifying" ||
                bookingPhase === "unconfirmed"
              }
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>
                {bookingPhase === "verifying"
                  ? "Verifying Status..."
                  : bookingPhase === "submitting"
                  ? "Booking Slot..."
                  : bookingPhase === "failed"
                  ? "Retry Confirm Appointment"
                  : "Confirm Appointment"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
