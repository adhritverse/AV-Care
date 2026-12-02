"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Save } from "lucide-react";
import DoctorShell from "@/components/layout/DoctorShell";
import { SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function DoctorProfilePage() {
  const { profile, getFreshToken, refreshProfile } = useAuthSession();

  const [phone, setPhone] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [biography, setBiography] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const doctorQuery = useQuery({
    queryKey: ["doctor", "self-profile", profile?.doctor_id],
    enabled: Boolean(profile?.doctor_id),
    queryFn: async () => {
      if (!profile?.doctor_id) return null;
      const res = await healthcareApi.getDoctor(profile.doctor_id);
      return res.data;
    },
  });

  useEffect(() => {
    if (profile) setPhone(profile.phone || "");
  }, [profile]);

  useEffect(() => {
    if (doctorQuery.data) {
      setQualification(doctorQuery.data.qualification || "");
      setExperience(doctorQuery.data.experience || "");
      setBiography(doctorQuery.data.biography || "");
    }
  }, [doctorQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaved(false);
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.updateAuthMe(token, { phone: phone.trim() });
      if (profile?.doctor_id) {
        await healthcareApi.updateMyDoctorProfile(token, {
          qualification: qualification.trim() || undefined,
          experience: experience.trim() || undefined,
          biography: biography.trim() || undefined,
        });
      }
      await refreshProfile();
      setSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorShell
      title="Clinician Profile"
      subtitle="Keep your medical credentials, experience, and contact details up to date."
    >
      {doctorQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-6 max-w-2xl space-y-4"
        >
          {saved && (
            <div className="p-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Doctor profile saved.</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Full Name</label>
              <input
                disabled
                value={profile?.name || ""}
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
          </div>

          {profile?.doctor_id && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Qualifications
                  </label>
                  <input
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Experience
                  </label>
                  <input
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Clinical Biography
                </label>
                <textarea
                  rows={4}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Profile"}</span>
          </button>
        </form>
      )}
    </DoctorShell>
  );
}
