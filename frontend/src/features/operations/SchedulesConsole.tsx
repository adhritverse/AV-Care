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
import type { DoctorSchedule } from "@/types/api";

const WEEK_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export default function SchedulesConsole() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [doctorId, setDoctorId] = useState("");
  const [workingDays, setWorkingDays] = useState<string[]>(["MON", "TUE", "WED", "THU", "FRI"]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [slotDuration, setSlotDuration] = useState(30);

  const schedulesQuery = useQuery({
    queryKey: ["admin", "schedules", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) =>
        healthcareApi.listSchedules(token, { page: 1, page_size: 50 })
      ),
  });

  const doctorsQuery = useQuery({
    queryKey: ["public", "doctors", "active-list"],
    queryFn: async () => {
      const res = await healthcareApi.listDoctors({ status: "ACTIVE", page: 1, page_size: 50 });
      return res.data;
    },
  });

  const doctorNameMap = new Map((doctorsQuery.data ?? []).map((d) => [d.id, d.name]));

  const toggleDay = (day: string) => {
    setWorkingDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.createSchedule(token, {
        doctor_id: doctorId,
        working_days: workingDays,
        start_time: startTime,
        end_time: endTime,
        slot_duration: Number(slotDuration),
      });
      setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ["admin", "schedules"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<DoctorSchedule>[] = [
    {
      key: "doctor",
      header: "Doctor",
      render: (s) => (
        <span className="font-semibold text-[#0F1F2E]">
          {doctorNameMap.get(s.doctor_id) || s.doctor_id}
        </span>
      ),
    },
    {
      key: "days",
      header: "Working Days",
      render: (s) => (
        <span className="text-xs font-mono text-[#334155]">
          {s.working_days.join(", ") || "—"}
        </span>
      ),
    },
    {
      key: "hours",
      header: "Shift Hours",
      render: (s) => (
        <span className="text-xs font-mono text-[#334155]">
          {s.start_time} – {s.end_time}
        </span>
      ),
    },
    {
      key: "slot",
      header: "Slot Duration",
      render: (s) => <span className="text-xs">{s.slot_duration} min</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <StatusBadge status={s.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#64748B]">
          Configure weekly consultation shifts, working days, and slot durations for physicians.
        </p>
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Schedule</span>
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
          <h2 className="text-base font-bold text-[#0F1F2E]">Assign Doctor Schedule</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <select
              required
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            >
              <option value="">Select Doctor *</option>
              {(doctorsQuery.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <select
              value={slotDuration}
              onChange={(e) => setSlotDuration(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            >
              <option value={15}>15 minutes</option>
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {WEEK_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  workingDays.includes(day)
                    ? "bg-[#1B56DB] text-white"
                    : "bg-[#F7F9FB] border border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                {day}
              </button>
            ))}
          </div>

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
              {saving ? "Saving..." : "Create Schedule"}
            </button>
          </div>
        </form>
      )}

      {schedulesQuery.isError ? (
        <ErrorState
          message={
            schedulesQuery.error instanceof ApiClientError
              ? schedulesQuery.error.message
              : "Failed to load schedules."
          }
          onRetry={() => void schedulesQuery.refetch()}
        />
      ) : (
        <DataTable
          rows={schedulesQuery.data?.data ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={schedulesQuery.isLoading}
          emptyTitle="No schedules defined"
          emptyDescription="Create a doctor schedule to generate real-time appointment availability."
        />
      )}
    </div>
  );
}
