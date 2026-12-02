"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Baby,
  Bone,
  Brain,
  Eye,
  HeartPulse,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const OPEN_MINUTES = 9 * 60; // 09:00 IST
const CLOSE_MINUTES = 17 * 60; // 17:00 IST

const HEALTH_CONCERNS = [
  { label: "Heart & Chest", icon: HeartPulse },
  { label: "Brain & Nerves", icon: Brain },
  { label: "Bones & Joints", icon: Bone },
  { label: "Child Care", icon: Baby },
  { label: "Skin & Allergy", icon: Sparkles },
  { label: "Eye & ENT", icon: Eye },
] as const;

function isHospitalOutpatientOpen(now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value || "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value || "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value || "0");

  const dayIdx = WEEKDAY_INDEX[weekday] ?? 1;
  const curMins = hour * 60 + minute;

  return dayIdx >= 1 && dayIdx <= 6 && curMins >= OPEN_MINUTES && curMins < CLOSE_MINUTES;
}

export default function HeroLiveStatus() {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const [activeChip, setActiveChip] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsOpen(isHospitalOutpatientOpen(new Date()));

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onMotionChange);

    const statusTimer = window.setInterval(() => {
      setIsOpen(isHospitalOutpatientOpen(new Date()));
    }, 60_000);

    return () => {
      mq.removeEventListener("change", onMotionChange);
      window.clearInterval(statusTimer);
    };
  }, []);

  useEffect(() => {
    if (!mounted || isPaused || prefersReducedMotion) return;

    const highlightTimer = window.setInterval(() => {
      setActiveChip((prev) => (prev + 1) % HEALTH_CONCERNS.length);
    }, 3000);

    return () => {
      window.clearInterval(highlightTimer);
    };
  }, [mounted, isPaused, prefersReducedMotion]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-hairline bg-gradient-to-br from-daylight via-surface to-cobalt-tint/60 p-5 sm:p-6 shadow-[0_20px_50px_-24px_rgba(15,31,46,0.18),0_4px_16px_-4px_rgba(27,86,219,0.08)]">
      {/* Decorative soft ambient blurs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-cobalt/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-sage-teal/15 blur-3xl"
      />

      <div className="relative z-10 space-y-5">
        {/* 1. Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 border-b border-hairline">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-lg bg-ink text-white flex items-center justify-center relative shrink-0"
            >
              <span className="w-3.5 h-0.5 bg-white rounded-full absolute" />
              <span className="w-0.5 h-3.5 bg-sage-teal rounded-full absolute" />
            </span>
            <p className="text-sm font-bold text-ink truncate">{HOSPITAL_INFO.campusName}</p>
          </div>

          <div role="status" className="shrink-0">
            {!mounted || isOpen === null ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-hairline bg-surface text-xs font-semibold text-slate-body">
                <span className="w-2 h-2 rounded-full bg-slate-muted" aria-hidden="true" />
                <span>Checking Hours</span>
              </span>
            ) : isOpen ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-900">
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
                </span>
                <span>Outpatient Open</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900">
                <span className="w-2 h-2 rounded-full bg-amber-600" aria-hidden="true" />
                <span>Outpatient Closed</span>
              </span>
            )}
          </div>
        </div>

        {/* 2. Flat Vector Hospital Illustration */}
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-2xl border border-hairline bg-gradient-to-b from-cobalt-tint/85 via-sage-tint/55 to-daylight px-3 pt-2 pb-0"
        >
          <svg
            viewBox="0 0 380 170"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-36 sm:h-44 block"
          >
            {/* Soft sky clouds */}
            <g className="animate-av-float">
              <ellipse cx="72" cy="34" rx="22" ry="9" fill="#FFFFFF" fillOpacity="0.85" />
              <ellipse cx="86" cy="31" rx="14" ry="8" fill="#FFFFFF" fillOpacity="0.9" />
              <ellipse cx="305" cy="28" rx="24" ry="9" fill="#FFFFFF" fillOpacity="0.85" />
              <ellipse cx="290" cy="26" rx="13" ry="7" fill="#FFFFFF" fillOpacity="0.9" />
            </g>

            {/* Ground & sidewalk */}
            <rect x="0" y="142" width="380" height="28" fill="#E2E8F0" fillOpacity="0.55" />
            <rect x="0" y="142" width="380" height="3" fill="#CBD5E1" />

            {/* Left & Right Trees / Plants */}
            <g>
              <rect x="33" y="116" width="6" height="26" rx="2" fill="#0F1F2E" fillOpacity="0.65" />
              <circle cx="36" cy="106" r="16" fill="#0D9488" fillOpacity="0.85" />
              <circle cx="26" cy="113" r="10" fill="#0D9488" />
              <circle cx="46" cy="114" r="10" fill="#14B8A6" fillOpacity="0.7" />
              <circle cx="62" cy="134" r="9" fill="#0D9488" fillOpacity="0.75" />
              <circle cx="348" cy="133" r="10" fill="#0D9488" fillOpacity="0.75" />
              <circle cx="360" cy="136" r="7" fill="#0D9488" />
            </g>

            {/* Side Hospital Wing (Left) */}
            <rect x="74" y="68" width="54" height="74" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="74" y="68" width="54" height="7" rx="2" fill="#E2E8F0" />
            <rect x="84" y="84" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="104" y="84" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="84" y="104" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="104" y="104" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />

            {/* Side Hospital Wing (Right) */}
            <rect x="234" y="68" width="54" height="74" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="234" y="68" width="54" height="7" rx="2" fill="#E2E8F0" />
            <rect x="244" y="84" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="264" y="84" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="244" y="104" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="264" y="104" width="13" height="12" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />

            {/* Main Central Hospital Building */}
            <rect x="122" y="42" width="118" height="100" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <rect x="122" y="42" width="118" height="10" rx="3" fill="#1B56DB" />

            {/* Rooftop Medical Cross Sign */}
            <g className="animate-av-float">
              <rect x="163" y="14" width="36" height="24" rx="6" fill="#0F1F2E" />
              <rect x="179" y="19" width="4" height="14" rx="1.5" fill="#0D9488" />
              <rect x="174" y="24" width="14" height="4" rx="1.5" fill="#FFFFFF" />
            </g>

            {/* Building Windows Grid */}
            <rect x="134" y="60" width="18" height="14" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="160" y="60" width="18" height="14" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="186" y="60" width="18" height="14" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="210" y="60" width="18" height="14" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />

            <rect x="134" y="82" width="18" height="14" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="160" y="82" width="18" height="14" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="186" y="82" width="18" height="14" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="210" y="82" width="18" height="14" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />

            {/* Entrance Canopy & Glass Doors */}
            <rect x="152" y="106" width="58" height="6" rx="2" fill="#0D9488" />
            <rect x="158" y="112" width="46" height="30" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeWidth="1.2" />
            <line x1="181" y1="112" x2="181" y2="142" stroke="#1B56DB" strokeWidth="1.2" />

            {/* Small Ambulance */}
            <g>
              <rect x="278" y="116" width="48" height="22" rx="4" fill="#FFFFFF" stroke="#0F1F2E" strokeWidth="1.4" />
              <path d="M326 122H337L343 130V138H326V122Z" fill="#EFF4FF" stroke="#0F1F2E" strokeWidth="1.4" strokeLinejoin="round" />
              <rect x="329" y="125" width="9" height="6" rx="1" fill="#1B56DB" fillOpacity="0.35" />
              {/* Siren */}
              <rect x="319" y="112" width="6" height="4" rx="1.5" fill="#B91C1C" />
              {/* Ambulance stripe & cross */}
              <rect x="279" y="130" width="46" height="3" fill="#B91C1C" />
              <rect x="294" y="120" width="3" height="8" rx="0.8" fill="#B91C1C" />
              <rect x="291.5" y="122.5" width="8" height="3" rx="0.8" fill="#B91C1C" />
              {/* Wheels */}
              <circle cx="291" cy="140" r="5" fill="#0F1F2E" />
              <circle cx="291" cy="140" r="2" fill="#E2E8F0" />
              <circle cx="332" cy="140" r="5" fill="#0F1F2E" />
              <circle cx="332" cy="140" r="2" fill="#E2E8F0" />
            </g>
          </svg>
        </div>

        {/* 3 & 4. Common Health Concerns */}
        <div className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-ink tracking-tight">
              What brings you in today?
            </h2>
            <p className="text-xs text-slate-body mt-0.5">
              Tap a concern to find the right specialist.
            </p>
          </div>

          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
            className="grid grid-cols-2 gap-2.5"
          >
            {HEALTH_CONCERNS.map((item, idx) => {
              const Icon = item.icon;
              const isHighlighted = mounted && !prefersReducedMotion && activeChip === idx;
              return (
                <Link
                  key={item.label}
                  href="/doctors"
                  aria-label={`Find a specialist for ${item.label}`}
                  className={`group min-h-[48px] flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl border transition-all duration-300 motion-reduce:transition-none hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 hover:border-cobalt/50 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                    isHighlighted
                      ? "bg-cobalt-tint/55 border-cobalt/50 ring-1 ring-cobalt/20 shadow-[0_8px_20px_-10px_rgba(27,86,219,0.35)]"
                      : "bg-surface/90 border-hairline"
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 motion-reduce:transition-none ${
                      isHighlighted
                        ? "bg-cobalt text-white"
                        : "bg-cobalt-tint text-cobalt group-hover:bg-cobalt group-hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-ink leading-snug">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 6. Bottom Triage & Emergency Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
          <a
            href={HOSPITAL_INFO.phoneHref}
            className="flex items-center gap-2.5 min-h-[44px] p-3 rounded-xl bg-danger-tint/85 border border-red-200 hover:bg-red-100/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
          >
            <div className="w-8 h-8 rounded-lg bg-danger text-white flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-danger font-semibold block">Urgent Triage Desk</span>
              <span className="font-mono font-bold text-ink">{HOSPITAL_INFO.phoneDisplay}</span>
            </div>
          </a>

          <div className="flex items-center gap-2.5 min-h-[44px] p-3 rounded-xl bg-sage-tint/80 border border-teal-200">
            <div className="w-8 h-8 rounded-lg bg-sage-teal text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-slate-body font-medium block">Emergency</span>
              <span className="font-semibold text-ink">Open 24/7</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
