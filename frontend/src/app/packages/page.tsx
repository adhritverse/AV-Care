import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock, Phone, Users } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { HEALTH_PACKAGES } from "@/constants/hospitalData";

const CHECKUP_STEPS = [
  {
    title: "Book",
    description: "Choose your package and pick a time slot online.",
  },
  {
    title: "Arrive",
    description: "Visit the AV Care campus at your booked slot.",
  },
  {
    title: "Tests",
    description: "Complete the checks listed in your package.",
  },
  {
    title: "Review",
    description: "A clinician goes over your results with you.",
  },
  {
    title: "Report",
    description: "Find your report in your Patient Portal.",
  },
] as const;

export default function PackagesPage() {
  return (
    <PublicPageLayout>
      <section className="bg-surface border-b border-hairline pt-7 pb-5 sm:pt-8 sm:pb-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
            Preventive Care Pathways
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Health Checkup Packages
          </h1>
          <p className="text-sm sm:text-base text-slate-body max-w-2xl leading-relaxed">
            Structured preventive screening pathways detailing included panels, clinical
            eligibility, and estimated visit duration.
          </p>
        </div>
      </section>

      <section className="pt-6 pb-10 sm:pt-8 sm:pb-12 bg-daylight">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div>
            <p className="lg:hidden text-xs font-medium text-slate-muted mb-1">
              Swipe to compare
            </p>

            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory overscroll-x-contain pt-4 pb-2 lg:overflow-visible lg:pb-0 lg:pt-4 lg:grid lg:grid-cols-3 lg:grid-rows-[auto_auto_auto_auto_auto_1fr_auto] lg:gap-x-6 lg:gap-y-0">
              {HEALTH_PACKAGES.map((pkg, index) => {
                const titleId = `package-title-${pkg.slug}`;
                const isFeatured = Boolean(pkg.highlighted);

                return (
                  <article
                    key={pkg.slug}
                    id={`package-${pkg.slug}`}
                    aria-labelledby={titleId}
                    className={`relative min-w-[85%] sm:min-w-[68%] lg:min-w-0 snap-center shrink-0 flex flex-col lg:grid lg:grid-rows-subgrid lg:row-span-7 p-6 lg:p-7 rounded-3xl motion-safe:transition motion-safe:duration-200 ${
                      isFeatured
                        ? "order-first lg:order-none border-2 border-cobalt bg-blue-50/40 shadow-lg shadow-cobalt/10 lg:-translate-y-2"
                        : "bg-surface border border-hairline shadow-xs motion-safe:hover:-translate-y-1 hover:border-cobalt/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {isFeatured && (
                        <span className="absolute -top-3 left-6 inline-flex items-center px-3 py-0.5 rounded-full bg-cobalt text-white text-[11px] font-semibold uppercase tracking-wider shadow-xs">
                          {pkg.tierLabel}
                        </span>
                      )}
                      <span className="text-xs font-semibold uppercase tracking-wide text-cobalt">
                        {pkg.tierLabel}
                      </span>
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-body">
                        Tier {index + 1}
                      </span>
                    </div>

                    <h2
                      id={titleId}
                      className="mt-2.5 text-xl font-semibold text-ink tracking-tight leading-snug"
                    >
                      {pkg.name}
                    </h2>

                    <p className="mt-1 flex items-start gap-2 text-sm font-medium text-slate-body leading-snug">
                      <Clock className="w-4 h-4 shrink-0 mt-0.5 text-cobalt" aria-hidden="true" />
                      <span>{pkg.durationEstimate}</span>
                    </p>

                    <p className="mt-3 text-sm text-slate-body leading-relaxed">
                      {pkg.summary}
                    </p>

                    <p className="mt-3 flex items-start gap-2 text-sm text-slate-body leading-relaxed">
                      <Users className="w-4 h-4 shrink-0 mt-0.5 text-cobalt" aria-hidden="true" />
                      <span>
                        <strong className="font-medium text-ink">For:</strong> {pkg.eligibility}
                      </span>
                    </p>

                    <ul className="mt-4 divide-y divide-hairline border-t border-hairline">
                      {pkg.includedServices.map((item) => (
                        <li
                          key={item}
                          className="py-2 flex items-start gap-2 text-sm text-slate-body leading-snug"
                        >
                          <Check
                            className="w-4 h-4 shrink-0 mt-0.5 text-sage-teal"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-5">
                      <Link
                        href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                        className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                          isFeatured
                            ? "bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white"
                            : "bg-surface border border-cobalt text-cobalt hover:bg-cobalt-tint active:bg-cobalt-tint"
                        }`}
                      >
                        <span>Book This Package</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="mt-16 lg:mt-20 border-t border-slate-200 pt-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-cobalt">
                ON THE DAY
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
                What a checkup visit looks like
              </h2>
            </div>

            <ol className="mt-8 divide-y divide-slate-200 lg:divide-y-0 lg:grid lg:grid-cols-5 lg:gap-5">
              {CHECKUP_STEPS.map((step, idx) => (
                <li
                  key={step.title}
                  className={`py-4 lg:py-0 flex items-start gap-3 lg:block min-w-0 ${
                    idx > 0 ? "lg:border-l lg:border-slate-200 lg:pl-5" : ""
                  }`}
                >
                  <span className="w-8 shrink-0 font-mono text-xs font-semibold text-cobalt pt-1 lg:block lg:w-auto lg:pt-0">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 lg:mt-2">
                    <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-body">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-10 rounded-2xl bg-white border border-slate-200 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-ink">Not sure which package suits you?</p>
                <p className="text-sm text-slate-body mt-0.5">
                  Our care desk can help you choose.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="tel:+919926961969"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-danger-tint border border-red-200 hover:bg-red-100/80 text-sm font-semibold text-danger motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                >
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>+91 9926961969</span>
                </a>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-daylight hover:border-cobalt/40 text-sm font-semibold text-ink hover:text-cobalt motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
                >
                  Write to us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
