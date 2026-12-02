"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { HOSPITAL_INFO } from "@/constants/hospitalData";
import { healthcareApi } from "@/services/healthcareApi";
import { ApiClientError } from "@/services/apiClient";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (subject.trim().length < 3) {
      setError("Please provide a short subject.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Please enter at least 10 characters in your message.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await healthcareApi.submitContact({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubmittedRef(res.data.id);
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not submit your inquiry right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
            Support & Desk Information
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
            Contact AV Care
          </h1>
          <p className="text-sm sm:text-base text-[#334155] max-w-2xl">
            Have a question about choosing a department, preparing for a visit, or hospital access?
            Reach our patient coordination desk below.
          </p>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#1B56DB] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E]">{HOSPITAL_INFO.campusName}</h2>
                <p className="text-sm text-[#334155] mt-0.5">
                  {HOSPITAL_INFO.addressLine1}, {HOSPITAL_INFO.addressLine2}
                </p>
                <a
                  href={HOSPITAL_INFO.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56DB] hover:underline mt-1.5"
                >
                  <span>View Map</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-4 border-t border-[#E2E8F0]">
              <Phone className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E]">Urgent Triage Desk</h2>
                <a
                  href={HOSPITAL_INFO.phoneHref}
                  className="text-sm font-semibold text-[#B91C1C] mt-0.5 block"
                >
                  {HOSPITAL_INFO.phoneDisplay}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-4 border-t border-[#E2E8F0]">
              <Mail className="w-5 h-5 text-[#1B56DB] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E]">Email Desk</h2>
                <a
                  href={`mailto:${HOSPITAL_INFO.email}`}
                  className="text-sm text-[#1B56DB] mt-0.5 block"
                >
                  {HOSPITAL_INFO.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-4 border-t border-[#E2E8F0]">
              <Clock className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
              <div className="text-xs text-[#334155] space-y-1">
                <h2 className="text-sm font-bold text-[#0F1F2E]">Clinic Hours</h2>
                <p>Outpatient Clinics: {HOSPITAL_INFO.hours.outpatient}</p>
                <p>Diagnostics: {HOSPITAL_INFO.hours.diagnostics}</p>
                <p>Emergency: {HOSPITAL_INFO.hours.emergency}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-5">
            {submittedRef ? (
              <div className="p-6 rounded-2xl bg-[#F0FDF4] border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#15803D]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Inquiry Submitted</span>
                </div>
                <p className="text-sm text-[#334155]">
                  Reference ID: <span className="font-mono font-semibold">{submittedRef}</span>. Our
                  desk team will follow up via email or phone shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F1F2E]">Send an Inquiry</h2>
                {error && (
                  <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Full Name *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    placeholder="Phone Number (optional)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                  <input
                    required
                    placeholder="Subject *"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                  />
                </div>

                <textarea
                  required
                  rows={4}
                  placeholder="How can our clinical desk assist you?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Inquiry"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
