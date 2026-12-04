"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Droplets, Mail, Phone, Save, ShieldAlert, User } from "lucide-react";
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

  const completeness = useMemo(() => {
    const fields = [name, phone, dateOfBirth, gender, bloodGroup, emergencyContact, address];
    const filled = fields.filter((v) => v && v.trim().length > 0).length;
    return Math.round((filled / fields.length) * 100);
  }, [name, phone, dateOfBirth, gender, bloodGroup, emergencyContact, address]);

  const initials = useMemo(() => {
    const parts = (name || profile?.name || "P").trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "P";
  }, [name, profile?.name]);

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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-5xl">
          <aside className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#EEF2FF] text-[#1B56DB] font-bold text-base flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0F1F2E] truncate">
                  {name || profile?.name || "Patient"}
                </h2>
                <p className="text-xs text-[#64748B] truncate flex items-center gap-1 mt-0.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>{profile?.email || "—"}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#334155]">Profile Completeness</span>
                <span className="font-bold text-[#1B56DB]">{completeness}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1B56DB] transition-all duration-300"
                  style={{ width: `${completeness}%` }}
                />
              </div>
              <p className="text-[11px] text-[#64748B]">
                Complete your details for faster check-in and emergency readiness.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-[#E2E8F0]">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-[#DC2626]" />
                  Blood Group
                </span>
                <p className="text-sm font-bold text-[#0F1F2E] mt-1">{bloodGroup || "—"}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[#1B56DB]" />
                  Phone
                </span>
                <p className="text-xs font-semibold text-[#0F1F2E] mt-1 truncate">
                  {phone || "Not set"}
                </p>
              </div>
            </div>
          </aside>

          <form
            onSubmit={handleSave}
            className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-6"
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

          <div className="pt-2 border-t border-[#E2E8F0] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </form>
        </div>
      )}
    </PatientPortalShell>
  );
}
