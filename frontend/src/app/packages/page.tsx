import React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { HEALTH_PACKAGES } from "@/constants/hospitalData";

export default function PackagesPage() {
  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
            Preventive Care Pathways
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
            Health Checkup Packages
          </h1>
          <p className="text-sm sm:text-base text-[#334155] max-w-2xl">
            Structured preventive screening pathways detailing included panels, clinical eligibility,
            and estimated visit duration.
          </p>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {HEALTH_PACKAGES.map((pkg) => (
            <article
              key={pkg.slug}
              className={`bg-white border rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 ${
                pkg.highlighted ? "border-[#1B56DB]" : "border-[#E2E8F0]"
              }`}
            >
              <div className="lg:col-span-5 space-y-3">
                <span className="inline-block text-xs font-semibold text-[#0D9488] bg-[#F0FDFA] px-2.5 py-0.5 rounded-full">
                  {pkg.tierLabel}
                </span>
                <h2 className="text-2xl font-bold text-[#0F1F2E]">{pkg.name}</h2>
                <p className="text-xs font-medium text-[#64748B]">
                  Estimated visit length: {pkg.durationEstimate}
                </p>
                <p className="text-sm text-[#334155] leading-relaxed">{pkg.summary}</p>
                <div className="p-3.5 rounded-xl bg-[#F7F9FB] border border-[#E2E8F0] text-xs text-[#334155]">
                  <strong className="text-[#0F1F2E] block">Recommended For</strong>
                  <span className="mt-0.5 block">{pkg.eligibility}</span>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Included Checks
                </h3>
                <ul className="space-y-2">
                  {pkg.includedServices.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-[#0F1F2E]">
                      <Check className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-3 flex flex-col justify-end">
                <Link
                  href={`/appointments/book?package=${encodeURIComponent(pkg.name)}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold"
                >
                  <span>Schedule Checkup</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </PublicPageLayout>
  );
}
