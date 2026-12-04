"use client";

import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, CheckCircle2, Loader2, Save, Trash2, User } from "lucide-react";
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
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      setImageUrl(doctorQuery.data.image || "");
    }
  }, [doctorQuery.data]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMsg("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Image must be 10 MB or smaller.");
      return;
    }

    setErrorMsg("");
    setSaved(false);
    setUploadingImage(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");

      const sigRes = await healthcareApi.getMediaUploadSignature(token, {
        purpose: "doctor_profile",
        filename: file.name,
        content_type: file.type,
        file_size: file.size,
      });
      const sig = sigRes.data;

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", sig.api_key);
      formData.append("timestamp", String(sig.timestamp));
      formData.append("signature", sig.signature);
      formData.append("folder", sig.folder);
      formData.append("public_id", sig.public_id);
      formData.append("type", sig.type);

      const uploadRes = await fetch(sig.upload_url, { method: "POST", body: formData });
      if (!uploadRes.ok) {
        throw new Error("Cloudinary upload failed.");
      }
      const uploaded = await uploadRes.json();

      await healthcareApi.confirmMediaUpload(token, {
        public_id: uploaded.public_id || sig.public_id,
        purpose: "doctor_profile",
        resource_type: "image",
        delivery_type: "upload",
        secure_url: uploaded.secure_url,
        bytes: uploaded.bytes || file.size,
        format: uploaded.format || "",
        width: uploaded.width || 0,
        height: uploaded.height || 0,
        filename: file.name,
      });

      setImageUrl(uploaded.secure_url);
      if (profile?.doctor_id) {
        await healthcareApi.updateMyDoctorProfile(token, { image: uploaded.secure_url });
        await doctorQuery.refetch();
      }
      setSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to upload profile image.");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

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
          image: imageUrl.trim(),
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

          {profile?.doctor_id && (
            <div className="flex items-center gap-4 pb-4 border-b border-[#E2E8F0]">
              <div className="w-16 h-16 rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] overflow-hidden flex items-center justify-center shrink-0">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={profile.name || "Doctor profile"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 text-[#94A3B8]" />
                )}
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#334155]">Profile Photo</p>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] text-xs font-semibold text-[#0F172A] disabled:opacity-60 cursor-pointer"
                  >
                    {uploadingImage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingImage ? "Uploading..." : imageUrl ? "Change Photo" : "Upload Photo"}</span>
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => setImageUrl("")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#64748B]">JPEG, PNG, or WebP up to 10 MB via Cloudinary.</p>
              </div>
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
