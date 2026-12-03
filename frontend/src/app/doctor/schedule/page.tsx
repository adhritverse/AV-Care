"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Save } from "lucide-react";
import DoctorShell from "@/components/layout/DoctorShell";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

const WEEK_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export default function DoctorSchedulePage() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [workingDays, setWorkingDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [slotDuration, setSlotDuration] = useState(30);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const scheduleQuery = useQuery({
    queryKey: ["doctor", "my-schedule", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getMyDoctorSchedule(token);
        return res.data;
      }),
  });

  useEffect(() => {
    const s = scheduleQuery.data;
    if (s && s.id) {
      setWorkingDays(s.working_days || []);
      setStartTime(s.start_time || "09:00");
      setEndTime(s.end_time || "17:00");
      setSlotDuration(s.slot_duration || 30);
    }
  }, [scheduleQuery.data]);

  const toggleDay = (day: string) => {
    setWorkingDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSavedMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.updateMyDoctorSchedule(token, {
        working_days: workingDays,
        start_time: startTime,
        end_time: endTime,
        slot_duration: Number(slotDuration),
      });
      setSavedMsg("Your weekly consultation schedule has been updated.");
      await queryClient.invalidateQueries({ queryKey: ["doctor", "my-schedule"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorShell
      title="My Consultation Schedule"
      subtitle="Manage your active working days, clinic hours, and slot duration."
    >
      {scheduleQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : scheduleQuery.isError ? (
        <ErrorState
          message={
            scheduleQuery.error instanceof ApiClientError
              ? scheduleQuery.error.message
              : "Could not load your schedule."
          }
          onRetry={() => void scheduleQuery.refetch()}
        />
      ) : !scheduleQuery.data || !scheduleQuery.data.id ? (
        <EmptyState
          title="No active schedule assigned yet"
          description="An administrator must create your initial clinical schedule before you can modify shift hours."
        />
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-6 max-w-2xl space-y-5"
        >
          {savedMsg && (
            <div className="p-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-2">Working Days</label>
            <div className="flex flex-wrap gap-2">
              {WEEK_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    workingDays.includes(day)
                      ? "bg-[#1B56DB] text-white"
                      : "bg-[#F7F9FB] border border-[#E2E8F0] text-[#64748B]"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Start Time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">End Time</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Slot Duration
              </label>
              <select
                value={slotDuration}
                onChange={(e) => setSlotDuration(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Update Schedule"}</span>
          </button>
        </form>
      )}
    </DoctorShell>
  );
}
