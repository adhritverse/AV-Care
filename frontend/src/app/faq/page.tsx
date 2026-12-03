"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  FileText,
  LayoutGrid,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { FAQ_ITEMS } from "@/constants/hospitalData";

const FAQ_CATEGORIES = [
  "All",
  "Appointments",
  "Medical Records",
  "Doctors & Visits",
  "Platform & Privacy",
] as const;

const CATEGORY_ICONS: Record<
  (typeof FAQ_CATEGORIES)[number],
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  All: LayoutGrid,
  Appointments: Calendar,
  "Medical Records": FileText,
  "Doctors & Visits": Stethoscope,
  "Platform & Privacy": ShieldCheck,
};

export default function FAQPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [openQuestion, setOpenQuestion] = useState<string | null>(FAQ_ITEMS[0]?.question || null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catOk = category === "All" || item.category === category;
      const qOk =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [search, category]);

  return (
    <PublicPageLayout>
      <section className="bg-gradient-to-b from-daylight to-surface border-b border-hairline py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
              Patient Help Center
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-ink tracking-tight leading-tight mt-1.5">
              Frequently Asked Questions
            </h1>
          </div>

          <div className="relative">
            <label htmlFor="faq-search" className="sr-only">
              Search frequently asked questions
            </label>
            <Search
              className="w-5 h-5 text-slate-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="faq-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions about visits, records, or access..."
              className="w-full h-[50px] pl-11 pr-4 rounded-2xl border border-hairline bg-surface text-base sm:text-sm text-ink placeholder:text-slate-muted shadow-xs hover:border-slate-300 focus-visible:outline-none focus-visible:border-cobalt focus-visible:ring-2 focus-visible:ring-cobalt/30 motion-safe:transition-colors"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 max-w-full sm:flex-wrap sm:overflow-visible sm:pb-0">
              {FAQ_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const isActive = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCategory(cat)}
                    className={`shrink-0 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border cursor-pointer whitespace-nowrap motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                      isActive
                        ? "bg-cobalt text-white border-cobalt shadow-xs"
                        : "bg-surface text-ink border-hairline hover:bg-daylight hover:border-slate-300"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            <p aria-live="polite" className="text-xs sm:text-sm font-medium text-slate-body">
              Showing {filtered.length} {filtered.length === 1 ? "question" : "questions"}
            </p>
          </div>
        </div>
      </section>

      <section className="py-10 sm:py-14 bg-daylight">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {filtered.length === 0 ? (
            <div className="bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-3 shadow-xs">
              <span className="w-12 h-12 rounded-2xl bg-cobalt-tint border border-cobalt/15 text-cobalt flex items-center justify-center">
                <Search className="w-5 h-5" aria-hidden="true" />
              </span>
              <p className="text-sm sm:text-base font-medium text-slate-body max-w-md">
                No matching questions found. Try clearing your search filter.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item, idx) => {
                const isOpen = openQuestion === item.question;
                const answerId = `faq-answer-${idx}`;
                return (
                  <div
                    key={item.question}
                    className={`rounded-2xl border shadow-xs motion-safe:transition-colors overflow-hidden ${
                      isOpen
                        ? "bg-cobalt-tint/45 border-cobalt/30 border-l-4 border-l-cobalt"
                        : "bg-surface border-hairline hover:border-cobalt/40"
                    }`}
                  >
                    <h2 className="m-0">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={answerId}
                        onClick={() => setOpenQuestion(isOpen ? null : item.question)}
                        className="w-full min-h-[56px] px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-ink cursor-pointer hover:bg-daylight/60 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cobalt"
                      >
                        <span className="min-w-0">{item.question}</span>
                        <ChevronDown
                          className={`w-5 h-5 shrink-0 motion-safe:transition-transform motion-safe:duration-200 ${
                            isOpen ? "rotate-180 text-cobalt" : "text-slate-muted"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </h2>
                    {isOpen && (
                      <div id={answerId} className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0">
                        <p className="text-sm sm:text-[15px] text-slate-body leading-relaxed max-w-3xl">
                          {item.answer}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
            <h2 className="text-xl font-bold text-ink">Still need help?</h2>

            <div className="p-4 rounded-xl bg-danger-tint border border-red-200 flex items-start sm:items-center gap-3">
              <Phone className="w-5 h-5 text-danger shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <p className="text-sm font-bold text-danger min-w-0">
                Urgent? Call the 24/7 Triage Desk{" "}
                <a
                  href="tel:+919926961969"
                  className="inline-flex items-center min-h-[44px] -my-2 px-1 font-semibold underline decoration-danger/50 hover:decoration-danger underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                >
                  +91 9926961969
                </a>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-hairline bg-surface hover:bg-daylight hover:border-cobalt/40 text-sm font-semibold text-ink hover:text-cobalt motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                <span>Contact the care desk</span>
                <ArrowRight className="w-4 h-4 shrink-0 text-cobalt" aria-hidden="true" />
              </Link>
              <a
                href="mailto:care@avcare.health"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-cobalt hover:bg-cobalt-tint hover:underline underline-offset-4 break-all motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>care@avcare.health</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
