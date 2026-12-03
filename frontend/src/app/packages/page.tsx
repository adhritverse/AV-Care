import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  ClipboardCheck,
  FileText,
  MapPin,
  Phone,
  Stethoscope,
} from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { HEALTH_PACKAGES } from "@/constants/hospitalData";

const CHECKUP_DAY_STEPS = [
  { label: "Book online", icon: Calendar },
  { label: "Arrive at the campus", icon: MapPin },
  { label: "Complete your tests", icon: ClipboardCheck },
  { label: "Specialist review", icon: Stethoscope },
  { label: "Report in your Patient Portal", icon: FileText },
] as const;

export default function PackagesPage() {
  return (
    <PublicPageLayout>
      <div className="motion-safe:scroll-smooth">
        <section className="bg-gradient-to-b from-daylight to-surface border-b border-hairline py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
              Preventive Care Pathways
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-ink tracking-tight leading-tight">
              Health Checkup Packages
            </h1>
            <p className="text-base sm:text-lg text-slate-body max-w-2xl leading-relaxed">
              Structured preventive screening pathways detailing included panels, clinical
              eligibility, and estimated visit duration.
            </p>
          </div>
        </section>

        <section className="py-10 sm:py-14 bg-daylight">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-ink">Which package fits you?</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {HEALTH_PACKAGES.map((pkg, index) => (
                  <a
                    key={pkg.slug}
                    href={`#package-${pkg.slug}`}
                    className="group flex flex-col justify-between gap-3 min-h-[44px] p-4 sm:p-5 rounded-2xl border border-hairline bg-surface hover:border-cobalt/50 hover:bg-cobalt-tint/25 shadow-xs motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-cobalt">
                          Tier {index + 1}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            pkg.highlighted
                              ? "bg-cobalt text-white"
                              : "text-teal-800 bg-sage-tint border border-sage-teal/25"
                          }`}
                        >
                          {pkg.tierLabel}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-ink group-hover:text-cobalt motion-safe:transition-colors">
                        {pkg.name}
                      </p>
                      <p className="text-xs text-slate-body leading-relaxed">
                        <strong className="font-semibold text-ink">Recommended For:</strong>{" "}
                        {pkg.eligibility}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              {HEALTH_PACKAGES.map((pkg, index) => {
                const titleId = `package-title-${pkg.slug}`;
                const isLast = index === HEALTH_PACKAGES.length - 1;
                const buildsOnPrevious =
                  index > 0 &&
                  pkg.includedServices.some((item) => /^All\s.+\s(?:items|panels)$/i.test(item));

                return (
                  <div key={pkg.slug} className="relative">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="hidden lg:block absolute left-8 -bottom-6 w-0.5 h-6 bg-cobalt/25"
                      />
                    )}
                    <article
                      id={`package-${pkg.slug}`}
                      aria-labelledby={titleId}
                      className={`scroll-mt-24 border rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 motion-safe:transition-colors ${
                        pkg.highlighted
                          ? "bg-cobalt-tint/45 border-cobalt ring-1 ring-cobalt/15 shadow-sm"
                          : "bg-surface border-hairline shadow-xs"
                      }`}
                    >
                      <div className="lg:col-span-4 space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center text-[11px] font-semibold uppercase tracking-wider text-cobalt bg-cobalt-tint border border-cobalt/20 px-2.5 py-0.5 rounded-full">
                            Tier {index + 1}
                          </span>
                          <span
                            className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                              pkg.highlighted
                                ? "bg-cobalt text-white"
                                : "text-teal-800 bg-sage-tint border border-sage-teal/25"
                            }`}
                          >
                            {pkg.tierLabel}
                          </span>
                        </div>
                        <h2 id={titleId} className="text-2xl font-bold text-ink">
                          {pkg.name}
                        </h2>
                        {buildsOnPrevious && (
                          <p className="text-xs font-semibold text-cobalt">
                            Builds on the previous package
                          </p>
                        )}
                        <p className="text-xs font-medium text-slate-body">
                          Estimated visit length: {pkg.durationEstimate}
                        </p>
                        <p className="text-sm text-slate-body leading-relaxed">{pkg.summary}</p>
                        <div className="p-3.5 rounded-xl bg-daylight border border-hairline text-xs text-slate-body">
                          <strong className="text-ink block">Recommended For</strong>
                          <span className="mt-0.5 block leading-relaxed">{pkg.eligibility}</span>
                        </div>
                      </div>

                      <div className="lg:col-span-5 space-y-3 min-w-0">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-body">
                          Included Checks
                        </h3>
                        <ul className="space-y-2.5">
                          {pkg.includedServices.map((item) => (
                            <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                              <Check
                                className="w-4 h-4 text-sage-teal shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="lg:col-span-3 flex flex-col justify-end min-w-0">
                        <Link
                          href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold shadow-xs motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                        >
                          <span>Book This Package</span>
                          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>

            <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
              <h2 className="text-xl font-bold text-ink">Your checkup day</h2>
              <ol className="relative grid grid-cols-1 lg:grid-cols-5 gap-5 lg:gap-4">
                <span
                  aria-hidden="true"
                  className="lg:hidden absolute left-5 top-5 bottom-5 w-px bg-hairline"
                />
                <span
                  aria-hidden="true"
                  className="hidden lg:block absolute top-5 left-10 right-10 h-px bg-hairline"
                />
                {CHECKUP_DAY_STEPS.map((step) => {
                  const Icon = step.icon;
                  return (
                    <li
                      key={step.label}
                      className="relative flex lg:flex-col items-center lg:items-start gap-3.5 lg:gap-3 min-w-0"
                    >
                      <span className="relative z-10 w-10 h-10 rounded-xl bg-cobalt-tint border border-cobalt/15 text-cobalt flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-ink leading-snug">
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <h2 className="text-lg sm:text-xl font-bold text-ink min-w-0">
                Not sure which package is right? Our care desk can guide you.
              </h2>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="tel:+919926961969"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-danger-tint border border-red-200 hover:bg-red-100/80 text-sm font-semibold text-danger motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                >
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>+91 9926961969</span>
                </a>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-hairline bg-surface hover:bg-daylight hover:border-cobalt/40 text-sm font-semibold text-ink hover:text-cobalt motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  <span>Contact the care desk</span>
                  <ArrowRight className="w-4 h-4 shrink-0 text-cobalt" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PublicPageLayout>
  );
}
