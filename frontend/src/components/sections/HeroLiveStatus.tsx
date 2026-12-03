"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Baby,
  Bone,
  Brain,
  Building2,
  ChevronDown,
  Eye,
  HeartPulse,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";
import type { Department } from "@/types/api";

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

interface HeroLiveStatusProps {
  className?: string;
  departments?: Department[];
  selectedDeptId?: string;
  onSelectDept?: (deptId: string) => void;
  onQuickStart?: (e: React.FormEvent) => void;
  isSignedIn?: boolean;
}

export default function HeroLiveStatus({
  className = "",
  departments = [],
  selectedDeptId = "",
  onSelectDept,
  onQuickStart,
  isSignedIn = false,
}: HeroLiveStatusProps) {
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
    <div
      className={`relative overflow-hidden rounded-2xl lg:rounded-3xl border border-hairline bg-surface p-4 sm:p-[18px] shadow-[0_18px_44px_-26px_rgba(15,31,46,0.16),0_2px_10px_-2px_rgba(15,31,46,0.04)] ${className}`}
    >
      <div className="relative z-10 space-y-2.5 lg:space-y-[clamp(8px,1.2svh,14px)]">
        {/* 1. Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-hairline">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg bg-ink text-white flex items-center justify-center relative shrink-0"
            >
              <span className="w-3 h-0.5 bg-white rounded-full absolute" />
              <span className="w-0.5 h-3 bg-sage-teal rounded-full absolute" />
            </span>
            <p className="text-xs sm:text-sm font-bold text-ink truncate">{HOSPITAL_INFO.campusName}</p>
          </div>

          <div role="status" className="shrink-0">
            {!mounted || isOpen === null ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-hairline bg-surface text-[11px] font-semibold text-slate-body">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-muted" aria-hidden="true" />
                <span>Checking Hours</span>
              </span>
            ) : isOpen ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-900">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                </span>
                <span>Outpatient Open</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-900">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-600" aria-hidden="true" />
                <span>Outpatient Closed</span>
              </span>
            )}
          </div>
        </div>

        {/* 2. Proportional Flat Vector Hospital Campus & Road Ambulance Illustration */}
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-hairline bg-gradient-to-b from-cobalt-tint/85 via-sage-tint/55 to-daylight px-2 pt-1.5 pb-0"
        >
          <svg
            viewBox="0 0 360 190"
            preserveAspectRatio="xMidYMax meet"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-[134px] sm:h-[148px] lg:h-[clamp(132px,18svh,192px)] block"
          >
            {/* Soft sky clouds */}
            <g className="animate-av-float">
              <ellipse cx="56" cy="30" rx="20" ry="8" fill="#FFFFFF" fillOpacity="0.85" />
              <ellipse cx="69" cy="27" rx="13" ry="7" fill="#FFFFFF" fillOpacity="0.9" />
              <ellipse cx="300" cy="26" rx="22" ry="8" fill="#FFFFFF" fillOpacity="0.85" />
              <ellipse cx="286" cy="24" rx="13" ry="6" fill="#FFFFFF" fillOpacity="0.9" />
            </g>

            {/* Campus walkway & foreground road */}
            <rect x="0" y="132" width="360" height="12" fill="#E2E8F0" fillOpacity="0.55" />
            <rect x="0" y="132" width="360" height="2.5" fill="#CBD5E1" />
            <rect x="0" y="144" width="360" height="46" fill="#DDE6F0" />
            <rect x="0" y="144" width="360" height="2.5" fill="#CBD5E1" />
            <line
              x1="16"
              y1="170"
              x2="344"
              y2="170"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeDasharray="14 10"
              strokeOpacity="0.85"
            />

            {/* Left & Right Trees / Landscaping */}
            <g>
              <rect x="31" y="106" width="6" height="26" rx="2" fill="#0F1F2E" fillOpacity="0.65" />
              <circle cx="34" cy="96" r="15" fill="#0D9488" fillOpacity="0.85" />
              <circle cx="24" cy="103" r="9.5" fill="#0D9488" />
              <circle cx="44" cy="104" r="9.5" fill="#14B8A6" fillOpacity="0.7" />
              <circle cx="57" cy="124" r="8" fill="#0D9488" fillOpacity="0.75" />
              <circle cx="326" cy="123" r="9.5" fill="#0D9488" fillOpacity="0.75" />
              <circle cx="338" cy="126" r="7" fill="#0D9488" />
            </g>

            {/* Side Hospital Wing (Left) */}
            <rect x="68" y="64" width="52" height="68" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="68" y="64" width="52" height="7" rx="2" fill="#E2E8F0" />
            <rect x="78" y="79" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="97" y="79" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="78" y="98" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="97" y="98" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />

            {/* Side Hospital Wing (Right) */}
            <rect x="216" y="64" width="52" height="68" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="216" y="64" width="52" height="7" rx="2" fill="#E2E8F0" />
            <rect x="226" y="79" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="245" y="79" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="226" y="98" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />
            <rect x="245" y="98" width="12" height="11" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.3" />

            {/* Main Central Hospital Building */}
            <rect x="114" y="38" width="108" height="94" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <rect x="114" y="38" width="108" height="10" rx="3" fill="#1B56DB" />

            {/* Rooftop Medical Cross Sign */}
            <g className="animate-av-float">
              <rect x="151" y="12" width="34" height="22" rx="5.5" fill="#0F1F2E" />
              <rect x="166" y="16.5" width="4" height="13" rx="1.4" fill="#0D9488" />
              <rect x="161.5" y="21" width="13" height="4" rx="1.4" fill="#FFFFFF" />
            </g>

            {/* Building Windows Grid */}
            <rect x="125" y="55" width="16" height="13" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="148" y="55" width="16" height="13" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="172" y="55" width="16" height="13" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />
            <rect x="195" y="55" width="16" height="13" rx="2.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.35" />

            <rect x="125" y="75" width="16" height="13" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="148" y="75" width="16" height="13" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="172" y="75" width="16" height="13" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />
            <rect x="195" y="75" width="16" height="13" rx="2.5" fill="#F0FDFA" stroke="#0D9488" strokeOpacity="0.35" />

            {/* Entrance Canopy & Glass Doors */}
            <rect x="141" y="99" width="54" height="6" rx="2" fill="#0D9488" />
            <rect x="147" y="105" width="42" height="27" rx="2" fill="#EFF4FF" stroke="#1B56DB" strokeWidth="1.2" />
            <line x1="168" y1="105" x2="168" y2="132" stroke="#1B56DB" strokeWidth="1.2" />

            {/* Side-View AV Care Ambulance Parked on Road in Front of Campus */}
            <g>
              {/* Soft road contact shadow */}
              <ellipse cx="268" cy="173.5" rx="45" ry="3.2" fill="#0F1F2E" fillOpacity="0.14" />
              {/* Patient care module */}
              <rect x="224" y="139" width="58" height="28" rx="4" fill="#FFFFFF" stroke="#0F1F2E" strokeWidth="1.5" />
              {/* Cab & windshield */}
              <path
                d="M282 145H298L308 155.5V167H282V145Z"
                fill="#EFF4FF"
                stroke="#0F1F2E"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M285 148.5H296.5L303 155.5H285V148.5Z"
                fill="#BFDBFE"
                stroke="#1B56DB"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              {/* Side observation window & bumper */}
              <rect x="260" y="145" width="14" height="7" rx="1.5" fill="#EFF4FF" stroke="#1B56DB" strokeOpacity="0.55" strokeWidth="1" />
              <rect x="306" y="159" width="3.5" height="4" rx="1" fill="#FDE68A" />
              <rect x="223" y="164.5" width="87" height="3" rx="1.5" fill="#0F1F2E" />
              {/* Dual emergency beacon lightbar */}
              <rect x="275" y="134.5" width="13" height="4.5" rx="2" fill="#0F1F2E" />
              <rect x="276.5" y="135.5" width="4.5" height="2.5" rx="1" fill="#1B56DB" />
              <rect x="282" y="135.5" width="4.5" height="2.5" rx="1" fill="#DC2626" />
              {/* Clinical side stripe (blue + teal) */}
              <rect x="225" y="157.5" width="56" height="3.2" fill="#1B56DB" />
              <rect x="225" y="160.8" width="56" height="1.8" fill="#0D9488" />
              {/* Medical cross + AV CARE badge */}
              <rect x="234.5" y="144" width="3.4" height="10" rx="0.9" fill="#DC2626" />
              <rect x="231.2" y="147.3" width="10" height="3.4" rx="0.9" fill="#DC2626" />
              <text
                x="245"
                y="151"
                fill="#0F1F2E"
                fontSize="4.6"
                fontWeight="700"
                fontFamily="system-ui, sans-serif"
                letterSpacing="0.04em"
              >
                AV
              </text>
              {/* Wheels */}
              <circle cx="241" cy="169.5" r="5.8" fill="#0F1F2E" />
              <circle cx="241" cy="169.5" r="2.6" fill="#E2E8F0" />
              <circle cx="241" cy="169.5" r="0.9" fill="#0F1F2E" />
              <circle cx="295" cy="169.5" r="5.8" fill="#0F1F2E" />
              <circle cx="295" cy="169.5" r="2.6" fill="#E2E8F0" />
              <circle cx="295" cy="169.5" r="0.9" fill="#0F1F2E" />
            </g>
          </svg>
        </div>

        {/* Preserved Department Selector + Quick Clinical Actions */}
        {onQuickStart && (
          <div className="space-y-2">
            <form
              onSubmit={onQuickStart}
              className="p-1 rounded-xl bg-daylight border border-hairline flex flex-col sm:flex-row gap-1.5"
            >
              <label htmlFor="quick-care-select" className="sr-only">
                Choose a department to begin booking
              </label>
              <div className="relative flex-1 min-w-0">
                <select
                  id="quick-care-select"
                  aria-label="Choose a department to begin booking"
                  value={selectedDeptId || departments[0]?.id || ""}
                  onChange={(e) => onSelectDept?.(e.target.value)}
                  className="w-full h-9 appearance-none pl-2.5 pr-8 rounded-lg bg-surface border border-hairline text-xs font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus:border-cobalt cursor-pointer"
                >
                  {departments.length === 0 ? (
                    <option value="">Browse all departments</option>
                  ) : (
                    departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-slate-body pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 h-9 min-h-[36px] px-3.5 rounded-lg bg-cobalt hover:bg-cobalt-dark text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <span>{isSignedIn ? "Start Booking" : "Start Booking"}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </form>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/doctors"
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-hairline bg-surface hover:bg-daylight text-xs font-semibold text-ink hover:text-cobalt transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <Stethoscope className="w-3.5 h-3.5 text-cobalt shrink-0" />
                <span>Find Doctors</span>
              </Link>
              <Link
                href="/departments"
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-hairline bg-surface hover:bg-daylight text-xs font-semibold text-ink hover:text-cobalt transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <Building2 className="w-3.5 h-3.5 text-cobalt shrink-0" />
                <span>Browse Departments</span>
              </Link>
            </div>
          </div>
        )}

        {/* 3 & 4. Common Health Concerns (2x3 portrait layout suited for narrower vertical campus panel) */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-ink tracking-tight">
              What brings you in today?
            </h2>
            <p className="text-[11px] text-slate-body">Tap to match specialist</p>
          </div>

          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
            className="grid grid-cols-2 gap-2"
          >
            {HEALTH_CONCERNS.map((item, idx) => {
              const Icon = item.icon;
              const isHighlighted = mounted && !prefersReducedMotion && activeChip === idx;
              return (
                <Link
                  key={item.label}
                  href="/doctors"
                  aria-label={`Find a specialist for ${item.label}`}
                  className={`group min-h-[38px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all duration-300 motion-reduce:transition-none hover:border-cobalt/50 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                    isHighlighted
                      ? "bg-cobalt-tint/55 border-cobalt/50 ring-1 ring-cobalt/20 shadow-xs"
                      : "bg-surface/90 border-hairline"
                  }`}
                >
                  <span
                    className={`w-6 h-6 xl:w-7 xl:h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-300 motion-reduce:transition-none ${
                      isHighlighted
                        ? "bg-cobalt text-white"
                        : "bg-cobalt-tint text-cobalt group-hover:bg-cobalt group-hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[11.5px] xl:text-xs font-semibold text-ink leading-tight">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 6. Bottom Triage & Emergency Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <a
            href={HOSPITAL_INFO.phoneHref}
            className="flex items-center gap-2 min-h-[42px] px-2.5 py-2 rounded-xl bg-danger-tint/85 border border-red-200 hover:bg-red-100/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
          >
            <div className="w-7 h-7 rounded-lg bg-danger text-white flex items-center justify-center shrink-0">
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="text-danger font-semibold text-[11px] block">Urgent Triage Desk</span>
              <span className="font-mono font-bold text-ink text-xs">{HOSPITAL_INFO.phoneDisplay}</span>
            </div>
          </a>

          <div className="flex items-center gap-2 min-h-[42px] px-2.5 py-2 rounded-xl bg-sage-tint/80 border border-teal-200">
            <div className="w-7 h-7 rounded-lg bg-sage-teal text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="text-slate-body font-medium text-[11px] block">Emergency</span>
              <span className="font-semibold text-ink text-xs">Open 24/7</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
