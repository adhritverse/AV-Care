"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Save } from "lucide-react";
import PatientPortalShell from "@/components/layout/PatientPortalShell";
import { ErrorState, SkeletonRows } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";

export default function PatientProfilePage() {
  const { profile, getFreshToken, refreshProfile } = useAuthSession();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const patientQuery = useQuery({
    queryKey: ["patient", "me", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) throw new Error("Missing token.");
      const res = await healthcareApi.getMyPatientProfile(token);
      return res.data;
    },
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setPhone(profile.phone || "");
    }
  }, [profile]);

  useEffect(() => {
    const p = patientQuery.data;
    if (p) {
      setDateOfBirth(p.date_of_birth || "");
      setGender(p.gender || "");
      setBloodGroup(p.blood_group || "");
      setAddress(p.address || "");
      setEmergencyContact(p.emergency_contact || "");
    }
  }, [patientQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSaved(false);
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.updateAuthMe(token, { name: name.trim(), phone: phone.trim() });
      await healthcareApi.updateMyPatientProfile(token, {
        date_of_birth: dateOfBirth || null,
        gender,
        blood_group: bloodGroup.trim(),
        address: address.trim(),
        emergency_contact: emergencyContact.trim(),
      });
      await refreshProfile();
      setSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <PatientPortalShell
      title="My Profile"
      subtitle="Keep your demographic and emergency contact details current before visits."
    >
      {patientQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : patientQuery.isError ? (
        <ErrorState
          message={
            patientQuery.error instanceof ApiClientError
              ? patientQuery.error.message
              : "Could not load your patient profile."
          }
          onRetry={() => void patientQuery.refetch()}
        />
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-6 max-w-2xl space-y-4"
        >
          {saved && (
            <div className="p-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Your patient profile has been saved.</span>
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
              <label className="block text-xs font-semibold text-[#334155] mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              >
                <option value="">Select</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Blood Group</label>
              <input
                placeholder="e.g., B+"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Emergency Contact
            </label>
            <input
              placeholder="Name & phone number"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Address</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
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
      )}
    </PatientPortalShell>
  );
}
