import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Compass, HeartHandshake, ShieldCheck } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";

export default function AboutPage() {
  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
              About AV Care
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F1F2E] tracking-tight">
              Designing healthcare software that respects patients&apos; time and attention.
            </h1>
            <p className="text-base text-[#334155] leading-relaxed">
              AV Care was shaped around a straightforward question: why does booking a doctor&apos;s visit or reading follow-up instructions still feel stressful? Our platform focuses on plain-language explanations, predictable scheduling, and calm operational coordination for clinic teams.
            </p>
          </div>
          <div className="lg:col-span-5 relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-slate-100">
            <Image
              src="https://images.pexels.com/photos/236380/pexels-photo-236380.jpeg?auto=compress&cs=tinysrgb&w=900"
              alt="AV Care medical campus"
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
            <Compass className="w-5 h-5 text-[#1B56DB]" />
            <h2 className="text-lg font-bold text-[#0F1F2E]">Clarity First</h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Every department guide, booking step, and consultation summary avoids unnecessary technical jargon so patients always know what comes next.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
            <HeartHandshake className="w-5 h-5 text-[#0D9488]" />
            <h2 className="text-lg font-bold text-[#0F1F2E]">Respect for Clinicians</h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Hospital staff and doctors get structured daily schedules, readable patient summaries, and low-friction status workflows.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
            <ShieldCheck className="w-5 h-5 text-[#1B56DB]" />
            <h2 className="text-lg font-bold text-[#0F1F2E]">Role-Verified Privacy</h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Every portal session is verified against AV Care role-based access rules so patient charts and administrative governance stay cleanly separated.
            </p>
          </div>
        </div>
      </section>

      <section className="pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F2EFE9] border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#0F1F2E]">Ready to explore the Care Journey?</h2>
              <p className="text-sm text-[#334155] mt-1">
                Browse departments or step through the 7-stage appointment experience.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/departments"
                className="px-4 py-2.5 rounded-lg bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F1F2E]"
              >
                Explore Departments
              </Link>
              <Link
                href="/appointments/book"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold"
              >
                <span>Book Visit</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
