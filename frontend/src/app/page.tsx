"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Package,
  Phone,
  Stethoscope,
} from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import CareJourneySection from "@/components/sections/CareJourneySection";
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
      {/* 1. Asymmetric Editorial Hero */}
      <section className="bg-surface border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
              <span className="w-2 h-2 rounded-full bg-cobalt" />
              <span>AV Care &bull; {HOSPITAL_INFO.operator}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[3.25rem] font-bold text-ink tracking-[-0.025em] leading-[1.12]">
              Healthcare guidance and scheduling built to feel calm from the first click.
            </h1>

            <p className="text-base sm:text-lg text-slate-body leading-relaxed max-w-2xl">
              Explore active clinical departments, inspect live physician schedules, and manage
              consultations across verified patient and clinician portals.
            </p>

            {/* Quick Care Finder */}
            <form
              onSubmit={handleQuickStart}
              className="p-2 rounded-xl bg-daylight border border-hairline flex flex-col sm:flex-row gap-2.5 max-w-xl"
            >
              <label htmlFor="quick-care-select" className="sr-only">
                Choose a department to begin booking
              </label>
              <div className="relative flex-1 min-w-0">
                <select
                  id="quick-care-select"
                  aria-label="Choose a department to begin booking"
                  value={quickDeptId || activeDepartments[0]?.id || ""}
                  onChange={(e) => setQuickDeptId(e.target.value)}
                  className="w-full h-11 appearance-none pl-3.5 pr-10 rounded-lg bg-surface border border-hairline text-sm font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus:border-cobalt cursor-pointer"
                >
                  {activeDepartments.length === 0 ? (
                    <option value="">Browse all departments</option>
                  ) : (
                    activeDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-slate-body pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 h-11 min-h-[44px] px-5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                <span>{isSignedIn ? "Start Booking" : "Sign In to Book"}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
              <Link
                href="/doctors"
                className="inline-flex items-center gap-2 min-h-[44px] py-1.5 text-sm font-semibold text-ink hover:text-cobalt hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <Stethoscope className="w-4 h-4 text-cobalt shrink-0" />
                <span>
                  {activeDoctors.length > 0
                    ? `Browse ${activeDoctors.length} Specialists`
                    : "Find a Specialist"}
                </span>
              </Link>
              <Link
                href={workspaceHref}
                className="inline-flex items-center gap-2 min-h-[44px] py-1.5 text-sm font-semibold text-ink hover:text-cobalt hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <CalendarCheck className="w-4 h-4 text-cobalt shrink-0" />
                <span>{isSignedIn ? "Open My Workspace" : "Account Sign In"}</span>
              </Link>
              <Link
                href="/packages"
                className="inline-flex items-center gap-2 min-h-[44px] py-1.5 text-sm font-semibold text-ink hover:text-cobalt hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <Package className="w-4 h-4 text-cobalt shrink-0" />
                <span>Preventive Health Packages</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroLiveStatus />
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
                      className={`w-full min-h-[48px] text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cobalt ${
                        active ? "bg-cobalt-tint" : "hover:bg-daylight"
                      }`}
                    >
                      <span
                        className={`text-sm font-semibold block truncate ${
                          active ? "text-cobalt" : "text-ink"
                        }`}
                      >
                        {dept.name}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          active ? "text-cobalt" : "text-slate-body"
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
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-sage-teal block">
                        {doc.department_name || doc.department_id}
                      </span>
                      <h3 className="text-lg font-bold text-ink mt-1">{doc.name}</h3>
                      <p className="text-xs font-semibold text-cobalt mt-0.5">
                        {doc.specialization}
                      </p>
                      <p className="text-xs text-slate-body mt-1">
                        {doc.qualification} &bull; {doc.experience}
                      </p>
                    </div>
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
                className={`rounded-2xl border p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-center transition-colors ${
                  pkg.highlighted
                    ? "bg-cobalt-tint/45 border-cobalt ring-1 ring-cobalt/15 shadow-sm"
                    : "bg-surface border-hairline shadow-xs"
                }`}
              >
                <div className="lg:col-span-4 space-y-2">
                  <span
                    className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                      pkg.highlighted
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
                    className={`w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                      pkg.highlighted ? "shadow-sm" : ""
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
