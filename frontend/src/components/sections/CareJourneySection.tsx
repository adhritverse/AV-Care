"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ClipboardCheck, Compass, Stethoscope, Building2 } from "lucide-react";

interface JourneyStep {
  number: string;
  title: string;
  shortLabel: string;
  headline: string;
  description: string;
  whatToExpect: string;
  ctaLabel: string;
  ctaHref: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CARE_JOURNEY_STEPS: JourneyStep[] = [
  {
    number: "01",
    title: "Explore Care",
    shortLabel: "Understand your options",
    headline: "Start with plain-language guidance, not medical guesswork.",
    description:
      "Browse how our clinic organizes primary care, specialty consultations, and preventive checkups so you know where to begin even if you are unsure of the medical term.",
    whatToExpect: "Clear explanations of symptoms, visit duration, and when to start with General Medicine.",
    ctaLabel: "Browse Health Packages",
    ctaHref: "/packages",
    icon: Compass,
  },
  {
    number: "02",
    title: "Choose Department",
    shortLabel: "Match your concern",
    headline: "Find the clinical division tailored to your symptoms.",
    description:
      "Compare our 8 departments side by side—from Cardiology and Neurology to Pediatrics and Orthopedics—with practical notes on when to visit and what to bring.",
    whatToExpect: "Every department page lists common visit reasons and diagnostic services upfront.",
    ctaLabel: "Explore Departments",
    ctaHref: "/departments",
    icon: Building2,
  },
  {
    number: "03",
    title: "Find Specialist",
    shortLabel: "Compare doctors",
    headline: "Review doctor experience, languages, and open clinic days.",
    description:
      "Filter specialists by department or clinical focus, read their plain-language care philosophy, and preview real available consultation times before committing.",
    whatToExpect: "Transparent clinic schedules showing morning and afternoon consultation windows.",
    ctaLabel: "Meet Our Doctors",
    ctaHref: "/doctors",
    icon: Stethoscope,
  },
  {
    number: "04",
    title: "Select Appointment",
    shortLabel: "Reserve a time slot",
    headline: "Pick an open time in seven calm, guided steps.",
    description:
      "Choose your date and time slot, share why you are visiting in your own words, and review everything on one summary screen—with no online payment required.",
    whatToExpect: "You receive a booking reference code immediately and can reschedule anytime.",
    ctaLabel: "Book Appointment",
    ctaHref: "/appointments/book",
    icon: CalendarCheck,
  },
  {
    number: "05",
    title: "Prepare for Consultation",
    shortLabel: "Arrive feeling ready",
    headline: "Know what to bring and track your visit in your Patient Portal.",
    description:
      "Before your visit, check personalized preparation notes—such as fasting guidelines or prior reports to carry—and view visit summaries afterward in clear language.",
    whatToExpect: "Timeline updates, preparation checklists, and organized visit summaries in one place.",
    ctaLabel: "Open Patient Portal",
    ctaHref: "/patient/dashboard",
    icon: ClipboardCheck,
  },
];

export default function CareJourneySection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = CARE_JOURNEY_STEPS[activeIdx];
  const ActiveIcon = current.icon;

  return (
    <section aria-labelledby="care-journey-heading" className="py-16 lg:py-24 bg-daylight border-y border-hairline">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-cobalt">
              The AV Care Journey
            </p>
            <h2 id="care-journey-heading" className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              Five clear steps from your first question to your consultation.
            </h2>
          </div>
          <p className="text-sm text-slate-body max-w-md">
            Select any stage below to see what happens and how AV Care keeps every step predictable.
          </p>
        </div>

        {/* Interactive Stepper Rail */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-1/2 inset-x-10 h-px bg-hairline -translate-y-1/2 pointer-events-none"
          />
          <div
            className="relative z-10 grid grid-cols-2 lg:grid-cols-5 gap-3"
            role="tablist"
            aria-label="Care Journey stages"
          >
            {CARE_JOURNEY_STEPS.map((step, idx) => {
              const isActive = idx === activeIdx;
              const StepIcon = step.icon;
              const isLast = idx === CARE_JOURNEY_STEPS.length - 1;
              return (
                <button
                  key={step.number}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIdx(idx)}
                  className={`text-left min-h-[88px] p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                    isLast ? "col-span-2 lg:col-span-1" : ""
                  } ${
                    isActive
                      ? "bg-surface border-cobalt shadow-md ring-2 ring-cobalt/15"
                      : "bg-surface/90 border-hairline hover:bg-surface hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-md ${
                        isActive
                          ? "bg-cobalt text-white"
                          : "bg-daylight text-slate-body border border-hairline"
                      }`}
                    >
                      {step.number}
                    </span>
                    <StepIcon
                      className={`w-4 h-4 ${isActive ? "text-cobalt" : "text-slate-body"}`}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink">{step.title}</p>
                    <p className="text-xs text-slate-body mt-0.5">{step.shortLabel}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Detail Panel */}
        <div
          role="tabpanel"
          className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xs"
        >
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-cobalt">
              <ActiveIcon className="w-4 h-4" />
              <span>
                Step {current.number} &mdash; {current.title}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
              {current.headline}
            </h3>
            <p className="text-sm sm:text-base text-slate-body leading-relaxed">
              {current.description}
            </p>
          </div>

          <div className="lg:col-span-4 bg-daylight border border-hairline rounded-xl p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cobalt">
                What to expect next
              </p>
              <p className="text-sm text-ink mt-1.5 leading-relaxed">
                {current.whatToExpect}
              </p>
            </div>
            <Link
              href={current.ctaHref}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
