"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Save } from "lucide-react";
import AdminShell from "@/components/layout/AdminShell";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function AdminProfilePage() {
  const { profile, getFreshToken, refreshProfile } = useAuthSession();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setPhone(profile.phone || "");
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaved(false);
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.updateAuthMe(token, { name: name.trim(), phone: phone.trim() });
      await refreshProfile();
      setSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="My Profile" subtitle="Manage your Hospital Administrator account details.">
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E2E8F0] rounded-2xl p-6 max-w-xl space-y-4"
      >
        {saved && (
          <div className="p-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Profile saved.</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
            {errorMsg}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">Full Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">Email</label>
          <input
            disabled
            value={profile?.email || ""}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-slate-100 text-sm text-[#64748B]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">Phone</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save Profile"}</span>
        </button>
      </form>
    </AdminShell>
  );
}
