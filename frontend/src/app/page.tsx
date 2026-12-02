"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronRight,
  FileText,
  Phone,
  Stethoscope,
} from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import CareJourneySection from "@/components/sections/CareJourneySection";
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
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
              <span>AV Care &bull; {HOSPITAL_INFO.operator}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[3.25rem] font-bold text-[#0F1F2E] tracking-[-0.025em] leading-[1.12]">
              Healthcare guidance and scheduling built to feel calm from the first click.
            </h1>

            <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-2xl">
              Explore active clinical departments, inspect live physician schedules, and manage
              consultations across verified patient and clinician portals.
            </p>

            {/* Quick Care Finder */}
            <form
              onSubmit={handleQuickStart}
              className="p-2 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] flex flex-col sm:flex-row gap-2 max-w-xl"
            >
              <label htmlFor="quick-care-select" className="sr-only">
                Choose a department to begin booking
              </label>
              <select
                id="quick-care-select"
                value={quickDeptId || activeDepartments[0]?.id || ""}
                onChange={(e) => setQuickDeptId(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-white border border-[#E2E8F0] text-sm font-medium text-[#0F1F2E] focus:outline-none focus:border-[#1B56DB]"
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
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>{isSignedIn ? "Start Booking" : "Sign In to Book"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm">
              <Link
                href="/doctors"
                className="font-semibold text-[#0F1F2E] hover:text-[#1B56DB] inline-flex items-center gap-1.5"
              >
                <Stethoscope className="w-4 h-4 text-[#1B56DB]" />
                <span>
                  {activeDoctors.length > 0
                    ? `Browse ${activeDoctors.length} Specialists`
                    : "Find a Specialist"}
                </span>
              </Link>
              <Link
                href={workspaceHref}
                className="font-semibold text-[#0F1F2E] hover:text-[#1B56DB] inline-flex items-center gap-1.5"
              >
                <CalendarCheck className="w-4 h-4 text-[#0D9488]" />
                <span>{isSignedIn ? "Open My Workspace" : "Account Sign In"}</span>
              </Link>
              <Link href="/packages" className="font-medium text-[#64748B] hover:text-[#0F1F2E]">
                Preventive Health Packages &rarr;
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F7F9FB] overflow-hidden">
              <div className="relative aspect-[4/4] w-full">
                <Image
                  src="/hero-doctor.jpg"
                  alt="Attending physician at AV Care"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover object-top"
                />
              </div>
              <div className="bg-white border-t border-[#E2E8F0] p-4 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[#64748B] block">Outpatient Hours</span>
                  <span className="font-semibold text-[#0F1F2E] mt-0.5 block">
                    {HOSPITAL_INFO.hours.outpatient}
                  </span>
                </div>
                <div className="border-l border-[#E2E8F0] pl-4">
                  <span className="text-[#64748B] block">Urgent Triage Desk</span>
                  <a
                    href={HOSPITAL_INFO.phoneHref}
                    className="font-semibold text-[#B91C1C] mt-0.5 inline-flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" />
                    {HOSPITAL_INFO.phoneDisplay}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Care Journey */}
      <CareJourneySection />

      {/* 3. Department Explorer */}
      <section className="py-16 lg:py-24 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1B56DB]">
                Clinical Divisions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E] tracking-tight mt-1">
                Which department fits what you need today?
              </h2>
            </div>
            <Link
              href="/departments"
              className="text-sm font-semibold text-[#1B56DB] hover:underline shrink-0"
            >
              View all departments &rarr;
            </Link>
          </div>

          {deptsQuery.isLoading ? (
            <div className="p-8 rounded-2xl border border-[#E2E8F0] text-sm text-[#64748B]">
              Loading departments...
            </div>
          ) : activeDepartments.length === 0 ? (
            <div className="p-8 rounded-2xl border border-[#E2E8F0] bg-[#F7F9FB] text-sm text-[#64748B]">
              No clinical departments have been published yet. Administrators can add departments in
              the operations console.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 border border-[#E2E8F0] rounded-2xl divide-y divide-[#E2E8F0] overflow-hidden bg-white">
                {activeDepartments.map((dept, idx) => {
                  const active = selectedDept?.id === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDeptIndex(idx)}
                      className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active ? "bg-[#EFF4FF]" : "hover:bg-[#F7F9FB]"
                      }`}
                    >
                      <span
                        className={`text-sm font-semibold block truncate ${
                          active ? "text-[#1B56DB]" : "text-[#0F1F2E]"
                        }`}
                      >
                        {dept.name}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          active ? "text-[#1B56DB]" : "text-[#64748B]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {selectedDept && (
                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                      Clinical Department
                    </span>
                    <span className="text-xs font-mono text-[#64748B]">
                      {selectedDept.doctor_count ?? 0} active doctors
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl font-bold text-[#0F1F2E]">{selectedDept.name}</h3>
                    <p className="text-sm text-[#334155] mt-2 leading-relaxed">
                      {selectedDept.long_description || selectedDept.description}
                    </p>
                  </div>

                  {selectedDept.highlights && selectedDept.highlights.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedDept.highlights.map((srv) => (
                        <li key={srv} className="flex items-start gap-2 text-sm text-[#0F1F2E]">
                          <Check className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                          <span>{srv}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link
                      href={`/appointments/book?department=${selectedDept.slug || selectedDept.id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold"
                    >
                      <span>Book Consultation</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/departments/${selectedDept.slug || selectedDept.id}`}
                      className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F7F9FB] text-sm font-semibold text-[#0F1F2E]"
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
      <section className="py-16 lg:py-24 bg-[#F7F9FB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1B56DB]">
                Medical Specialists
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E] tracking-tight mt-1">
                Attending physicians across our hospital departments
              </h2>
            </div>
            <Link
              href="/doctors"
              className="text-sm font-semibold text-[#1B56DB] hover:underline shrink-0"
            >
              Search all specialists &rarr;
            </Link>
          </div>

          {activeDoctors.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-sm text-[#64748B]">
              Published specialist profiles will appear here once added by hospital administration.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeDoctors.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0D9488] block">
                        {doc.department_name || doc.department_id}
                      </span>
                      <h3 className="text-lg font-bold text-[#0F1F2E] mt-0.5">{doc.name}</h3>
                      <p className="text-xs font-semibold text-[#1B56DB] mt-0.5">
                        {doc.specialization}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1">
                        {doc.qualification} &bull; {doc.experience}
                      </p>
                    </div>
                    {doc.biography && (
                      <p className="text-sm text-[#334155] leading-relaxed line-clamp-3">
                        {doc.biography}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 pt-2 border-t border-[#E2E8F0]">
                    <Link
                      href={`/doctors/${doc.slug || doc.id}`}
                      className="flex-1 py-2 px-3 rounded-lg border border-[#E2E8F0] text-center text-xs font-semibold text-[#0F1F2E] hover:bg-[#F7F9FB]"
                    >
                      View Profile
                    </Link>
                    <Link
                      href={`/appointments/book?doctor=${doc.slug || doc.id}`}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-center text-xs font-semibold"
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
      <section className="py-16 lg:py-24 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1B56DB]">
                Preventive Screening Pathways
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E] tracking-tight mt-1">
                Understandable checkup packages
              </h2>
            </div>
            <Link
              href="/packages"
              className="text-sm font-semibold text-[#1B56DB] hover:underline shrink-0"
            >
              Full package details &rarr;
            </Link>
          </div>

          <div className="border border-[#E2E8F0] rounded-2xl divide-y divide-[#E2E8F0] bg-white">
            {HEALTH_PACKAGES.map((pkg) => (
              <div
                key={pkg.slug}
                className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                <div className="lg:col-span-4 space-y-2">
                  <span className="inline-block text-xs font-semibold text-[#0D9488] bg-[#F0FDFA] px-2.5 py-0.5 rounded-full">
                    {pkg.tierLabel}
                  </span>
                  <h3 className="text-xl font-bold text-[#0F1F2E]">{pkg.name}</h3>
                  <p className="text-xs font-medium text-[#64748B]">{pkg.durationEstimate}</p>
                  <p className="text-sm text-[#334155] leading-relaxed pt-1">{pkg.summary}</p>
                </div>

                <div className="lg:col-span-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2.5">
                    Included Checks
                  </p>
                  <ul className="space-y-1.5">
                    {pkg.includedServices.map((chk) => (
                      <li key={chk} className="flex items-start gap-2 text-sm text-[#0F1F2E]">
                        <Check className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3 flex flex-col justify-end lg:items-end">
                  <Link
                    href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F1F2E] hover:bg-[#1E293B] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <span>Schedule Pathway</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Portal Bridge + FAQ */}
      <section className="py-16 lg:py-24 bg-[#F7F9FB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B56DB]">
              <FileText className="w-4 h-4" />
              <span>Role-Verified Portals</span>
            </div>
            <h2 className="text-2xl font-bold text-[#0F1F2E]">
              Clear coordination for patients and care teams
            </h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Sign in with your account to reach your dedicated Super Admin, Hospital Admin,
              Doctor, or Patient workspace automatically.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={workspaceHref}
                className="px-5 py-2.5 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold"
              >
                {isSignedIn ? "Open My Workspace" : "Sign In"}
              </Link>
              {!isSignedIn && (
                <Link
                  href="/sign-up"
                  className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#0F1F2E] hover:bg-[#F7F9FB]"
                >
                  Create Patient Account
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
                  Patient Guidance
                </p>
                <h2 className="text-2xl font-bold text-[#0F1F2E] mt-1">Common Questions</h2>
              </div>
              <Link href="/faq" className="text-sm font-semibold text-[#1B56DB] hover:underline">
                All FAQs &rarr;
              </Link>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#E2E8F0]">
              {FAQ_ITEMS.slice(0, 4).map((faq) => (
                <details key={faq.question} className="p-5 group">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-semibold text-sm text-[#0F1F2E]">
                    <span>{faq.question}</span>
                    <span className="text-xs font-medium text-[#1B56DB] shrink-0">Read</span>
                  </summary>
                  <p className="text-sm text-[#334155] mt-2.5 leading-relaxed">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
