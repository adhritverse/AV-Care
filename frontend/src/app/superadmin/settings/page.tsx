"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Save } from "lucide-react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function SuperAdminSettingsPage() {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [hospitalName, setHospitalName] = useState("AV Care Medical Center");
  const [supportEmail, setSupportEmail] = useState("care@avcare.health");
  const [supportPhone, setSupportPhone] = useState("+91 9926961969");
  const [defaultSlotDuration, setDefaultSlotDuration] = useState("30");
  const [bookingWindowDays, setBookingWindowDays] = useState("30");
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ["superadmin", "settings", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getSystemSettings(token);
        return res.data;
      }),
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    const map = new Map(settingsQuery.data.map((s) => [s.setting_key, s.setting_value]));
    if (map.has("hospital_name")) setHospitalName(String(map.get("hospital_name")));
    if (map.has("support_email")) setSupportEmail(String(map.get("support_email")));
    if (map.has("support_phone")) setSupportPhone(String(map.get("support_phone")));
    if (map.has("default_slot_duration")) setDefaultSlotDuration(String(map.get("default_slot_duration")));
    if (map.has("booking_window_days")) setBookingWindowDays(String(map.get("booking_window_days")));
  }, [settingsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSavedMsg("");
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.updateSystemSettings(token, [
        { setting_key: "hospital_name", setting_value: hospitalName.trim(), category: "organization" },
        { setting_key: "support_email", setting_value: supportEmail.trim(), category: "organization" },
        { setting_key: "support_phone", setting_value: supportPhone.trim(), category: "organization" },
        {
          setting_key: "default_slot_duration",
          setting_value: Number(defaultSlotDuration) || 30,
          category: "scheduling",
        },
        {
          setting_key: "booking_window_days",
          setting_value: Number(bookingWindowDays) || 30,
          category: "scheduling",
        },
      ]);
      setSavedMsg("System and organization settings saved.");
      await queryClient.invalidateQueries({ queryKey: ["superadmin", "settings"] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SuperAdminShell
      title="System & Organization Settings"
      subtitle="Manage hospital identity, scheduling rules, and global platform parameters."
    >
      {settingsQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : settingsQuery.isError ? (
        <ErrorState
          message={
            settingsQuery.error instanceof ApiClientError
              ? settingsQuery.error.message
              : "Failed to load system settings."
          }
          statusCode={settingsQuery.error instanceof ApiClientError ? settingsQuery.error.status : undefined}
          onRetry={() => void settingsQuery.refetch()}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Organization / Hospital Name
              </label>
              <input
                required
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Primary Support Email
              </label>
              <input
                type="email"
                required
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Helpdesk Phone
              </label>
              <input
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Default Slot Duration (minutes)
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={defaultSlotDuration}
                onChange={(e) => setDefaultSlotDuration(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Advance Booking Window (days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={bookingWindowDays}
                onChange={(e) => setBookingWindowDays(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Configuration"}</span>
          </button>
        </form>
      )}
    </SuperAdminShell>
  );
}
