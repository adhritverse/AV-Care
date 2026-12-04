"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Phone,
  Stethoscope,
} from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import CareJourneySection from "@/components/sections/CareJourneySection";
import HeroHeartStethoscopeArt from "@/components/sections/HeroHeartStethoscopeArt";
import HeroLiveStatus from "@/components/sections/HeroLiveStatus";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";
import { healthcareApi } from "@/services/healthcareApi";
import { FAQ_ITEMS, HEALTH_PACKAGES, HOSPITAL_INFO } from "@/constants/hospitalData";

export default function HomePage() {
  const router = useRouter();
  const { isSignedIn, profile } = useAuthSession();

  const deptsQuery = useQuery({
    queryKey: ["public", "departments"],
    queryFn: async () => {
      const res = await healthcareApi.listDepartments({ status: "ACTIVE", page: 1, page_size: 20 });
      return res.data;
    },
  });

  const doctorsQuery = useQuery({
    queryKey: ["public", "doctors"],
    queryFn: async () => {
      const res = await healthcareApi.listDoctors({ status: "ACTIVE", page: 1, page_size: 12 });
      return res.data;
    },
  });

  const activeDepartments = deptsQuery.data ?? [];
  const activeDoctors = doctorsQuery.data ?? [];

  const [quickDeptId, setQuickDeptId] = useState("");
  const [selectedDeptIndex, setSelectedDeptIndex] = useState(0);
  const selectedDept = activeDepartments[selectedDeptIndex] || activeDepartments[0];

  const workspaceHref = profile ? getDashboardPathForRole(profile.role) : "/sign-in";

  const handleQuickStart = (e: React.FormEvent) => {
    e.preventDefault();
    const targetDept = quickDeptId || activeDepartments[0]?.id;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
    router.push(targetDept ? `/appointments/book?department=${targetDept}` : "/appointments/book");
  };

  return (
    <PublicPageLayout>
      {/* 1. Editorial Serif Hero — sized dynamically to fit cleanly within 100svh - 65px navbar on desktop */}
      <section className="bg-gradient-to-br from-[#FAF7F2] via-[#FFFFFF] to-[#F7F9FB] border-b border-hairline lg:min-h-[calc(100svh-65px)] flex items-center">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-[clamp(16px,2.2vh,32px)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-center">
          <div className="lg:col-span-7 space-y-[clamp(16px,2.2vh,26px)]">
            <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-cobalt">
              <span className="h-px w-8 bg-cobalt/65" aria-hidden="true" />
              <span>YOUR HEALTH. OUR PRIORITY.</span>
            </div>

            <div className="flex flex-row items-center justify-between gap-3 sm:gap-5 lg:gap-7">
              <h1 className="font-serif text-[clamp(2.65rem,4.65vw,4.9rem)] font-semibold text-ink tracking-[-0.024em] leading-[1.03]">
                Better Care.
                <br />
                A{" "}
                <span className="relative inline-block text-cobalt">
                  Healthier
                  <svg
                    viewBox="0 0 216 18"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 left-0 w-full h-[13px] -rotate-[1.4deg] overflow-visible"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M 3 12.5 C 58 5.2, 146 4.4, 213 9.5"
                      stroke="#1B56DB"
                      strokeWidth="3.1"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 22 15.5 C 80 11, 148 10.6, 198 13"
                      stroke="#0D9488"
                      strokeWidth="1.4"
                      strokeOpacity="0.55"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <br />
                Tomorrow.
              </h1>

              <div className="shrink-0" aria-hidden="true">
                <HeroHeartStethoscopeArt className="w-[108px] h-[76px] sm:w-[128px] sm:h-[92px] xl:w-[152px] xl:h-[108px]" />
              </div>
            </div>

            <p className="text-base sm:text-[1.0625rem] xl:text-[1.15rem] text-slate-body leading-relaxed max-w-[36rem]">
              Experience advanced healthcare, expert doctors, and compassionate care &mdash; all
              under one roof.
            </p>

            {/* Primary CTA & Section Anchor */}
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href={isSignedIn ? "/appointments/book" : "/sign-in"}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 sm:px-6 py-2.5 rounded-xl bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm sm:text-base font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                <span>Book Your Appointment</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>

              <a
                href="#care-journey"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 sm:px-6 py-2.5 rounded-xl bg-surface border border-hairline hover:border-slate-300 text-ink hover:text-cobalt text-sm sm:text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                <span>How It Works</span>
                <ChevronRight className="w-4 h-4 text-cobalt shrink-0" />
              </a>
            </div>

            {/* Compact Editorial Trust Indicators */}
            <div className="pt-4 border-t border-hairline/90 flex flex-wrap items-center gap-x-7 gap-y-2 text-xs sm:text-sm font-medium text-ink">
              {["Trusted Care", "Expert Doctors", "Quality Healthcare"].map((label) => (
                <div key={label} className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-cobalt-tint text-cobalt inline-flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[2.5]" aria-hidden="true" />
                  </span>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <HeroLiveStatus
              className="w-full max-w-[424px] xl:max-w-[438px]"
              departments={activeDepartments}
              selectedDeptId={quickDeptId}
              onSelectDept={setQuickDeptId}
              onQuickStart={handleQuickStart}
              isSignedIn={isSignedIn}
            />
          </div>
        </div>
      </section>

      {/* 2. Care Journey */}
      <CareJourneySection />

      {/* 3. Department Explorer */}
      <section className="py-16 lg:py-24 bg-surface border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
                Clinical Divisions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1.5">
                Which department fits what you need today?
              </h2>
            </div>
            <Link
              href="/departments"
              className="inline-flex items-center min-h-[44px] text-sm font-semibold text-cobalt hover:underline underline-offset-4 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              View all departments &rarr;
            </Link>
          </div>

          {/* // TODO: deptsQuery error state should show ErrorState, not the empty message (logic change, needs teammate approval) */}
          {deptsQuery.isLoading ? (
            <div className="w-full p-8 rounded-2xl border border-hairline bg-daylight text-sm text-slate-body">
              Loading departments...
            </div>
          ) : activeDepartments.length === 0 ? (
            <div className="w-full bg-daylight border border-hairline rounded-2xl p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-cobalt-tint border border-cobalt/15 text-cobalt flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-lg font-bold text-ink">
                  Not sure which department to choose?
                </h3>
                <p className="text-sm text-slate-body leading-relaxed">
                  Our clinical directory is refreshing right now. Start with General Medicine or
                  speak directly with our 24/7 triage desk for guidance.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/appointments/book"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <span>Book General Medicine</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={HOSPITAL_INFO.phoneHref}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg border border-hairline bg-surface hover:bg-daylight text-ink text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <Phone className="w-4 h-4 text-danger" />
                  <span>Call Triage Desk</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-5 border border-hairline rounded-2xl divide-y divide-hairline overflow-hidden bg-surface shadow-xs">
                {activeDepartments.map((dept, idx) => {
                  const active = selectedDept?.id === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDeptIndex(idx)}
                      className={`w-full min-h-[48px] text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cobalt ${active ? "bg-cobalt-tint" : "hover:bg-daylight"
                        }`}
                    >
                      <span
                        className={`text-sm font-semibold block truncate ${active ? "text-cobalt" : "text-ink"
                          }`}
                      >
                        {dept.name}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${active ? "text-cobalt" : "text-slate-body"
                          }`}
                      />
                    </button>
                  );
                })}
              </div>

              {selectedDept && (
                <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cobalt">
                      Clinical Department
                    </span>
                    <span className="text-xs font-mono font-medium text-slate-body">
                      {selectedDept.doctor_count ?? 0} active doctors
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl font-bold text-ink">{selectedDept.name}</h3>
                    <p className="text-sm text-slate-body mt-2 leading-relaxed">
                      {selectedDept.long_description || selectedDept.description}
                    </p>
                  </div>

                  {selectedDept.highlights && selectedDept.highlights.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedDept.highlights.map((srv) => (
                        <li key={srv} className="flex items-start gap-2 text-sm text-ink">
                          <Check className="w-4 h-4 text-sage-teal shrink-0 mt-0.5" />
                          <span>{srv}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link
                      href={`/appointments/book?department=${selectedDept.slug || selectedDept.id}`}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                    >
                      <span>Book Consultation</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/departments/${selectedDept.slug || selectedDept.id}`}
                      className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg border border-hairline hover:bg-daylight text-sm font-semibold text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                    >
                      Department Details
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Medical Team Showcase */}
      <section className="py-16 lg:py-24 bg-daylight">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
                Medical Specialists
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1.5">
                Attending physicians across our hospital departments
              </h2>
            </div>
            <Link
              href="/doctors"
              className="inline-flex items-center min-h-[44px] text-sm font-semibold text-cobalt hover:underline underline-offset-4 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              Search all specialists &rarr;
            </Link>
          </div>

          {/* // TODO: doctorsQuery error state should show ErrorState, not the empty message (logic change, needs teammate approval) */}
          {activeDoctors.length === 0 ? (
            <div className="w-full bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-cobalt-tint border border-cobalt/15 text-cobalt flex items-center justify-center">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-lg font-bold text-ink">
                  Need help finding the right physician?
                </h3>
                <p className="text-sm text-slate-body leading-relaxed">
                  Specialist availability is updated throughout the day. Book a General Medicine
                  visit or call our triage desk to be matched with an attending doctor.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/appointments/book"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <span>Book General Medicine</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={HOSPITAL_INFO.phoneHref}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg border border-hairline bg-surface hover:bg-daylight text-ink text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <Phone className="w-4 h-4 text-danger" />
                  <span>Call Triage Desk</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeDoctors.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="bg-surface border border-hairline rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xs hover:border-cobalt/40 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-xl border border-hairline bg-daylight overflow-hidden flex items-center justify-center shrink-0">
                        {doc.image ? (
                          <img
                            src={doc.image}
                            alt={doc.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Stethoscope className="w-5 h-5 text-sage-teal" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-sage-teal block">
                          {doc.department_name || doc.department_id}
                        </span>
                        <h3 className="text-lg font-bold text-ink mt-0.5 truncate">{doc.name}</h3>
                        <p className="text-xs font-semibold text-cobalt mt-0.5">
                          {doc.specialization}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-body">
                      {doc.qualification} &bull; {doc.experience}
                    </p>
                    {doc.biography && (
                      <p className="text-sm text-slate-body leading-relaxed line-clamp-3">
                        {doc.biography}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 pt-3 border-t border-hairline">
                    <Link
                      href={`/doctors/${doc.slug || doc.id}`}
                      className="flex-1 inline-flex items-center justify-center min-h-[44px] py-2 px-3 rounded-lg border border-hairline text-center text-xs font-semibold text-ink hover:bg-daylight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                    >
                      View Profile
                    </Link>
                    <Link
                      href={`/appointments/book?doctor=${doc.slug || doc.id}`}
                      className="flex-1 inline-flex items-center justify-center min-h-[44px] py-2 px-3 rounded-lg bg-cobalt hover:bg-cobalt-dark text-white text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                    >
                      Book Visit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Preventive Health Packages */}
      <section className="py-16 lg:py-24 bg-surface border-y border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
                Preventive Screening Pathways
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1.5">
                Understandable checkup packages
              </h2>
            </div>
            <Link
              href="/packages"
              className="inline-flex items-center min-h-[44px] text-sm font-semibold text-cobalt hover:underline underline-offset-4 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              Full package details &rarr;
            </Link>
          </div>

          <div className="space-y-4">
            {HEALTH_PACKAGES.map((pkg) => (
              <div
                key={pkg.slug}
                className={`rounded-2xl border p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-center transition-colors ${pkg.highlighted
                  ? "bg-cobalt-tint/45 border-cobalt ring-1 ring-cobalt/15 shadow-sm"
                  : "bg-surface border-hairline shadow-xs"
                  }`}
              >
                <div className="lg:col-span-4 space-y-2">
                  <span
                    className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${pkg.highlighted
                      ? "bg-cobalt text-white"
                      : "text-sage-teal bg-sage-tint"
                      }`}
                  >
                    {pkg.tierLabel}
                  </span>
                  <h3 className="text-xl font-bold text-ink">{pkg.name}</h3>
                  <p className="text-xs font-medium text-slate-body">{pkg.durationEstimate}</p>
                  <p className="text-sm text-slate-body leading-relaxed pt-1">{pkg.summary}</p>
                </div>

                <div className="lg:col-span-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-body mb-2.5">
                    Included Checks
                  </p>
                  <ul className="space-y-2">
                    {pkg.includedServices.map((chk) => (
                      <li key={chk} className="flex items-start gap-2 text-sm text-ink">
                        <Check className="w-4 h-4 text-sage-teal shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3 flex flex-col justify-center lg:items-end">
                  <Link
                    href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                    className={`w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${pkg.highlighted ? "shadow-sm" : ""
                      }`}
                  >
                    <span>Book This Package</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Portal Bridge + FAQ */}
      <section className="py-16 lg:py-24 bg-daylight">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-xs">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
                <FileText className="w-4 h-4" />
                <span>Role-Verified Portals</span>
              </div>
              <h2 className="text-2xl font-bold text-ink">
                Clear coordination for patients and care teams
              </h2>
              <p className="text-sm text-slate-body leading-relaxed">
                Sign in with your account to reach your dedicated Super Admin, Hospital Admin,
                Doctor, or Patient workspace automatically.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={workspaceHref}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                {isSignedIn ? "Open My Workspace" : "Sign In"}
              </Link>
              {!isSignedIn && (
                <Link
                  href="/sign-up"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg border border-hairline text-sm font-semibold text-ink hover:bg-daylight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  Create Patient Account
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
                  Patient Guidance
                </p>
                <h2 className="text-2xl font-bold text-ink mt-1.5">Common Questions</h2>
              </div>
              <Link
                href="/faq"
                className="inline-flex items-center min-h-[44px] text-sm font-semibold text-cobalt hover:underline underline-offset-4 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                All FAQs &rarr;
              </Link>
            </div>

            <div className="bg-surface border border-hairline rounded-2xl divide-y divide-hairline shadow-xs overflow-hidden">
              {FAQ_ITEMS.slice(0, 4).map((faq) => (
                <details key={faq.question} className="group">
                  <summary className="min-h-[56px] p-5 flex items-center justify-between gap-4 cursor-pointer list-none font-semibold text-sm text-ink hover:bg-daylight/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cobalt [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="w-4 h-4 text-slate-body shrink-0 transition-transform duration-200 group-open:rotate-180"
                    />
                  </summary>
                  <div className="px-5 pb-5 pt-0.5 text-sm text-slate-body leading-relaxed">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
