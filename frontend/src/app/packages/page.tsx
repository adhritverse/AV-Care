import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock, Phone, Users } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { HEALTH_PACKAGES } from "@/constants/hospitalData";

const CHECKUP_STRIP_STEPS = [
  "Book",
  "Arrive",
  "Tests",
  "Specialist review",
  "Portal report",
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <p className="lg:hidden text-xs font-medium text-slate-muted mb-2">
              Swipe to compare
            </p>

            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory overscroll-x-contain pb-2 lg:overflow-visible lg:pb-0 lg:pt-4 lg:grid lg:grid-cols-3 lg:gap-6 lg:items-stretch">
              {HEALTH_PACKAGES.map((pkg, index) => {
                const titleId = `package-title-${pkg.slug}`;
                const isFeatured = Boolean(pkg.highlighted);

                return (
                  <article
                    key={pkg.slug}
                    id={`package-${pkg.slug}`}
                    aria-labelledby={titleId}
                    className={`relative min-w-[85%] sm:min-w-[68%] lg:min-w-0 snap-center shrink-0 flex flex-col h-full p-6 sm:p-7 rounded-3xl border motion-safe:transition-colors ${
                      isFeatured
                        ? "order-first lg:order-none bg-ink border-ink text-white shadow-md lg:-translate-y-3 lg:shadow-xl"
                        : "bg-surface border-hairline text-ink shadow-xs hover:border-cobalt/40"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-6 right-6 font-mono text-5xl font-bold leading-none select-none ${
                        isFeatured ? "text-white/10" : "text-ink/10"
                      }`}
                    >
                      0{index + 1}
                    </span>

                    <div className="min-h-[28px] flex items-center pr-14">
                      {isFeatured ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-cobalt text-white text-[11px] font-semibold uppercase tracking-wider">
                          {pkg.tierLabel}
                        </span>
                      ) : (
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt">
                          {pkg.tierLabel}
                        </p>
                      )}
                    </div>

                    <h2
                      id={titleId}
                      className={`mt-3 text-xl font-bold tracking-tight leading-snug lg:min-h-[3.5rem] ${
                        isFeatured ? "text-white" : "text-ink"
                      }`}
                    >
                      {pkg.name}
                    </h2>

                    <p
                      className={`mt-2.5 flex items-start gap-2 text-sm font-medium leading-snug lg:min-h-[2.5rem] ${
                        isFeatured ? "text-slate-300" : "text-slate-body"
                      }`}
                    >
                      <Clock
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isFeatured ? "text-blue-300" : "text-cobalt"
                        }`}
                        aria-hidden="true"
                      />
                      <span>{pkg.durationEstimate}</span>
                    </p>

                    <p
                      className={`mt-3 text-sm leading-relaxed line-clamp-3 lg:min-h-[4.25rem] ${
                        isFeatured ? "text-slate-300" : "text-slate-body"
                      }`}
                    >
                      {pkg.summary}
                    </p>

                    <p
                      className={`mt-3 flex items-start gap-2 text-sm leading-relaxed lg:min-h-[4.25rem] ${
                        isFeatured ? "text-slate-300" : "text-slate-body"
                      }`}
                    >
                      <Users
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isFeatured ? "text-blue-300" : "text-cobalt"
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        <strong className={`font-semibold ${isFeatured ? "text-white" : "text-ink"}`}>
                          For:
                        </strong>{" "}
                        {pkg.eligibility}
                      </span>
                    </p>

                    <ul
                      className={`mt-4 divide-y border-t ${
                        isFeatured
                          ? "divide-white/15 border-white/15"
                          : "divide-hairline border-hairline"
                      }`}
                    >
                      {pkg.includedServices.map((item) => (
                        <li
                          key={item}
                          className={`py-2 flex items-start gap-2 text-sm leading-snug ${
                            isFeatured ? "text-slate-200" : "text-ink"
                          }`}
                        >
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isFeatured ? "text-teal-300" : "text-sage-teal"
                            }`}
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-5">
                      <Link
                        href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                        className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                          isFeatured ? "focus-visible:ring-offset-ink" : "focus-visible:ring-offset-surface"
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

          <div className="bg-surface border border-hairline rounded-2xl px-4 py-5 sm:px-8 sm:py-6 shadow-xs">
            <ol
              aria-label="Checkup day steps"
              className="max-w-3xl mx-auto flex items-start overflow-x-auto overscroll-x-contain pb-1 sm:pb-0 sm:grid sm:grid-cols-5 sm:overflow-visible"
            >
              {CHECKUP_STRIP_STEPS.map((step, idx) => (
                <li
                  key={step}
                  className="min-w-[92px] sm:min-w-0 flex-1 shrink-0 px-2 flex flex-col items-center text-center gap-2"
                >
                  <div className="relative w-full flex items-center justify-center">
                    {idx > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-1/2 top-1/2 -translate-y-1/2 h-px bg-hairline"
                      />
                    )}
                    {idx < CHECKUP_STRIP_STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 right-0 top-1/2 -translate-y-1/2 h-px bg-hairline"
                      />
                    )}
                    <span className="relative z-10 w-7 h-7 rounded-full bg-cobalt-tint border border-cobalt/25 text-cobalt font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-ink leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 text-center text-sm text-slate-body">
            <span>Not sure which one? Call the care desk</span>
            <a
              href="tel:+919926961969"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-danger-tint border border-red-200 hover:bg-red-100/80 text-xs sm:text-sm font-semibold text-danger motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>+91 9926961969</span>
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center min-h-[44px] px-1.5 font-semibold text-cobalt hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
            >
              or write to us
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
