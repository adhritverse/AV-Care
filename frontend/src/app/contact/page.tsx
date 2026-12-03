"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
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
      <section className="bg-gradient-to-b from-daylight to-surface border-b border-hairline py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
            Support & Desk Information
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-ink tracking-tight leading-tight">
            Contact AV Care
          </h1>
          <p className="text-base sm:text-lg text-slate-body max-w-2xl leading-relaxed">
            Have a question about choosing a department, preparing for a visit, or hospital access?
            Reach our patient coordination desk below.
          </p>
        </div>
      </section>

      <section className="py-10 sm:py-14 bg-daylight">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-6 sm:p-8 flex flex-col gap-5 shadow-xs">
            <div className="p-4 rounded-xl bg-danger-tint border border-red-200 flex items-start gap-3">
              <Phone className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-danger">
                  Urgent? Call the 24/7 Triage Desk
                </p>
                <a
                  href="tel:+919926961969"
                  className="inline-flex items-center min-h-[44px] -my-1.5 text-sm font-semibold text-danger hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                >
                  +91 9926961969
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-cobalt-tint text-cobalt flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">{HOSPITAL_INFO.campusName}</h2>
                <p className="text-sm text-slate-body mt-0.5 leading-relaxed">
                  {HOSPITAL_INFO.addressLine1}, {HOSPITAL_INFO.addressLine2}
                </p>
                <a
                  href={HOSPITAL_INFO.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-hairline bg-surface hover:bg-daylight hover:border-cobalt/40 text-xs font-semibold text-cobalt mt-2.5 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <span>View Map</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5 pt-5 border-t border-hairline">
              <span className="w-10 h-10 rounded-xl bg-cobalt-tint text-cobalt flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">Email Desk</h2>
                <a
                  href={`mailto:${HOSPITAL_INFO.email}`}
                  className="inline-flex items-center min-h-[44px] -my-1.5 text-sm font-medium text-cobalt hover:underline underline-offset-4 break-all rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  {HOSPITAL_INFO.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5 pt-5 border-t border-hairline">
              <span className="w-10 h-10 rounded-xl bg-cobalt-tint text-cobalt flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 text-sm text-ink space-y-1.5">
                <h2 className="text-sm font-bold text-ink">Clinic Hours</h2>
                <p className="leading-relaxed">
                  <span className="font-medium text-slate-body">Outpatient Clinics:</span>{" "}
                  {HOSPITAL_INFO.hours.outpatient}
                </p>
                <p className="leading-relaxed">
                  <span className="font-medium text-slate-body">Diagnostics:</span>{" "}
                  {HOSPITAL_INFO.hours.diagnostics}
                </p>
                <p className="leading-relaxed">
                  <span className="font-medium text-slate-body">Emergency:</span>{" "}
                  {HOSPITAL_INFO.hours.emergency}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6 sm:p-8 flex flex-col shadow-xs">
            {submittedRef ? (
              <div
                role="status"
                className="p-6 sm:p-8 rounded-2xl bg-sage-tint border border-sage-teal/30 space-y-4"
              >
                <div className="flex items-center gap-2.5 text-base font-bold text-teal-800">
                  <CheckCircle2 className="w-5 h-5 text-sage-teal shrink-0" aria-hidden="true" />
                  <span>Inquiry Submitted</span>
                </div>
                <p className="text-sm text-ink leading-relaxed">
                  Reference ID:{" "}
                  <span className="inline-block px-2 py-0.5 rounded-md bg-surface border border-sage-teal/25 font-mono font-semibold text-ink">
                    {submittedRef}
                  </span>
                  . Our desk team will follow up via email or phone shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold cursor-pointer motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 flex-1 flex flex-col">
                <h2 className="text-lg sm:text-xl font-bold text-ink">Send an Inquiry</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-name"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Full Name <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-hairline bg-daylight text-base sm:text-sm text-ink placeholder:text-slate-muted hover:border-slate-300 hover:bg-surface focus:bg-surface focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-email"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Email Address <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      placeholder="Email Address *"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-hairline bg-daylight text-base sm:text-sm text-ink placeholder:text-slate-muted hover:border-slate-300 hover:bg-surface focus:bg-surface focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-phone"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Phone Number{" "}
                      <span className="text-xs font-normal text-slate-body">(optional)</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="Phone Number (optional)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-hairline bg-daylight text-base sm:text-sm text-ink placeholder:text-slate-muted hover:border-slate-300 hover:bg-surface focus:bg-surface focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-subject"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Subject <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      required
                      placeholder="Subject *"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-hairline bg-daylight text-base sm:text-sm text-ink placeholder:text-slate-muted hover:border-slate-300 hover:bg-surface focus:bg-surface focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
                    />
                  </div>
                </div>

                <div className="min-w-0 flex-1 flex flex-col">
                  <label
                    htmlFor="contact-message"
                    className="block text-sm font-semibold text-ink mb-1.5"
                  >
                    Message <span className="text-danger" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    placeholder="How can our clinical desk assist you?"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full min-h-[140px] flex-1 resize-y px-3.5 py-3 rounded-xl border border-hairline bg-daylight text-base sm:text-sm text-ink placeholder:text-slate-muted hover:border-slate-300 hover:bg-surface focus:bg-surface focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-danger-tint border border-red-200 text-xs sm:text-sm font-medium text-danger"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2
                          className="w-4 h-4 shrink-0 motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      "Submit Inquiry"
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
