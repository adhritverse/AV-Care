"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  ClipboardCheck,
  Compass,
  Pause,
  Play,
  Stethoscope,
} from "lucide-react";
import AmbulanceIllustration from "@/components/sections/AmbulanceIllustration";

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

// Desktop zig-zag path stations in SVG viewBox (1000 x 280)
const DESKTOP_STATIONS = [
  { x: 100, y: 92, align: "top" as const },
  { x: 300, y: 164, align: "bottom" as const },
  { x: 500, y: 92, align: "top" as const },
  { x: 700, y: 164, align: "bottom" as const },
  { x: 900, y: 92, align: "top" as const },
];

// Mobile alternating vertical zig-zag stations in SVG viewBox (360 x 576 matching 5x80px cards + 4x44px corridors)
const MOBILE_STATIONS = [
  { x: 316, y: 40, side: "left-card" as const },
  { x: 44, y: 164, side: "right-card" as const },
  { x: 316, y: 288, side: "left-card" as const },
  { x: 44, y: 412, side: "right-card" as const },
  { x: 316, y: 536, side: "left-card" as const },
];

const DESKTOP_FORWARD_PATH =
  "M 100 92 C 192 92, 208 164, 300 164 C 392 164, 408 92, 500 92 C 592 92, 608 164, 700 164 C 792 164, 808 92, 900 92";
const DESKTOP_RETURN_PATH =
  "M 900 92 C 974 92, 974 268, 900 268 L 100 268 C 26 268, 26 92, 100 92";

const MOBILE_FORWARD_PATH =
  "M 316 40 L 316 70 C 316 102, 44 102, 44 134 L 44 194 C 44 226, 316 226, 316 258 L 316 318 C 316 350, 44 350, 44 382 L 44 442 C 44 474, 316 474, 316 506 L 316 536";

const FORWARD_LEG_MS = 3200;
const RETURN_LEG_MS = 3200;
const TOTAL_CYCLE_MS = FORWARD_LEG_MS * 4 + RETURN_LEG_MS; // 16s complete loop
const CLICK_GLIDE_MS = 560;
const MANUAL_HOLD_MS = 4500;

function easeStationCruise(localT: number): number {
  const t = Math.max(0, Math.min(1, localT));
  if (t < 0.26) {
    return (t / 0.26) * 0.03;
  }
  const u = (t - 0.26) / 0.74;
  const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  return 0.03 + eased * 0.97;
}

function cycleFractionToProgress(frac: number): number {
  const f = ((frac % 1) + 1) % 1;
  const forwardShare = (FORWARD_LEG_MS * 4) / TOTAL_CYCLE_MS;
  if (f < forwardShare) {
    const scaled = (f / forwardShare) * 4;
    const leg = Math.floor(scaled);
    const local = scaled - leg;
    return Math.min(4, leg + easeStationCruise(local));
  }
  const returnFrac = (f - forwardShare) / (1 - forwardShare);
  const smoothReturn =
    returnFrac < 0.5
      ? 2 * returnFrac * returnFrac
      : 1 - Math.pow(-2 * returnFrac + 2, 2) / 2;
  return 4 + smoothReturn;
}

function stationProgressToCycleFraction(targetIdx: number): number {
  const clamped = Math.max(0, Math.min(4, targetIdx));
  return (clamped * FORWARD_LEG_MS) / TOTAL_CYCLE_MS;
}

function clampDeg(deg: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, deg));
}

export default function CareJourneySection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isHoverOrFocusPaused, setIsHoverOrFocusPaused] = useState(false);
  const [isReturningVisual, setIsReturningVisual] = useState(false);

  const desktopForwardPathRef = useRef<SVGPathElement | null>(null);
  const desktopReturnPathRef = useRef<SVGPathElement | null>(null);
  const desktopProgPathRef = useRef<SVGPathElement | null>(null);
  const desktopAmbRef = useRef<HTMLDivElement | null>(null);

  const mobileForwardPathRef = useRef<SVGPathElement | null>(null);
  const mobileProgPathRef = useRef<SVGPathElement | null>(null);
  const mobileAmbRef = useRef<HTMLDivElement | null>(null);

  const desktopTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileTabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const activeIdxRef = useRef(0);
  const returningRef = useRef(false);
  const cycleFracRef = useRef(0);
  const progressRef = useRef(0);
  const lastFrameTsRef = useRef<number | null>(null);
  const manualHoldUntilRef = useRef<number>(0);
  const glideRef = useRef<{
    startProgress: number;
    targetProgress: number;
    startTs: number;
  } | null>(null);

  const isEffectivelyPaused =
    prefersReducedMotion || isUserPaused || isHoverOrFocusPaused;
  const pausedRef = useRef(isEffectivelyPaused);
  pausedRef.current = isEffectivelyPaused;

  /**
   * Sample the real SVG motion paths directly with getPointAtLength() and update DOM
   * coordinates + curve tangent rotation without React state updates per frame.
   */
  const applyPoseToDom = useCallback((p: number) => {
    const normP = ((p % 5) + 5) % 5;
    const isRet = normP > 4;

    // 1. Desktop Zig-Zag SVG Motion Path
    const dfPath = desktopForwardPathRef.current;
    const drPath = desktopReturnPathRef.current;
    const dProg = desktopProgPathRef.current;
    const dAmb = desktopAmbRef.current;

    if (dfPath && dAmb) {
      const fLen = dfPath.getTotalLength();
      let x = DESKTOP_STATIONS[0].x;
      let y = DESKTOP_STATIONS[0].y;
      let scaleX = 1;
      let rotDeg = 0;
      let opacity = 1;
      let trailFrac = 0;

      if (!isRet) {
        const s = (normP / 4) * fLen;
        const pt = dfPath.getPointAtLength(s);
        const ptBefore = dfPath.getPointAtLength(Math.max(0, s - 4));
        const ptAfter = dfPath.getPointAtLength(Math.min(fLen, s + 4));
        const dx = ptAfter.x - ptBefore.x;
        const dy = ptAfter.y - ptBefore.y;
        x = pt.x;
        y = pt.y;
        rotDeg = clampDeg((Math.atan2(dy, Math.max(0.001, dx)) * 180) / Math.PI, 24);
        trailFrac = normP / 4;
      } else if (drPath) {
        const rLen = drPath.getTotalLength();
        const rFrac = normP - 4;
        const s = rFrac * rLen;
        const pt = drPath.getPointAtLength(s);
        const ptBefore = drPath.getPointAtLength(Math.max(0, s - 4));
        const ptAfter = drPath.getPointAtLength(Math.min(rLen, s + 4));
        const dx = ptAfter.x - ptBefore.x;
        const dy = ptAfter.y - ptBefore.y;
        x = pt.x;
        y = pt.y;

        if (dx < -0.5) {
          scaleX = -1;
          rotDeg = clampDeg((Math.atan2(dy, -dx) * 180) / Math.PI, 16);
        } else if (Math.abs(dx) <= 0.5) {
          // Smooth horizontal turn transition on outer bends
          scaleX = rFrac < 0.5 ? 0.15 : -0.15;
          rotDeg = 0;
        } else {
          scaleX = 1;
          rotDeg = clampDeg((Math.atan2(dy, dx) * 180) / Math.PI, 16);
        }
        opacity = 0.88;
        trailFrac = Math.max(0, 1 - rFrac * 1.15);
      }

      dAmb.style.left = `${(x / 10).toFixed(3)}%`;
      dAmb.style.top = `${((y / 280) * 100).toFixed(3)}%`;
      dAmb.style.opacity = String(opacity);
      dAmb.style.transform = `translate(-50%, -62%) scaleX(${scaleX}) rotate(${rotDeg.toFixed(1)}deg)`;

      if (dProg) {
        dProg.style.strokeDasharray = `${fLen.toFixed(2)}`;
        dProg.style.strokeDashoffset = `${(fLen * (1 - trailFrac)).toFixed(2)}`;
      }
    }

    // 2. Mobile Vertical Zig-Zag SVG Motion Path
    const mfPath = mobileForwardPathRef.current;
    const mProg = mobileProgPathRef.current;
    const mAmb = mobileAmbRef.current;

    if (mfPath && mAmb) {
      const mLen = mfPath.getTotalLength();
      const forwardFrac = !isRet ? normP / 4 : Math.max(0, 1 - (normP - 4));
      const s = forwardFrac * mLen;
      const pt = mfPath.getPointAtLength(s);
      const ptBefore = mfPath.getPointAtLength(Math.max(0, s - 4));
      const ptAfter = mfPath.getPointAtLength(Math.min(mLen, s + 4));
      const dx = ptAfter.x - ptBefore.x;
      const mobileScaleX = isRet ? (dx >= 0 ? -1 : 1) : dx < -0.5 ? -1 : 1;

      mAmb.style.left = `${((pt.x / 360) * 100).toFixed(3)}%`;
      mAmb.style.top = `${((pt.y / 576) * 100).toFixed(3)}%`;
      mAmb.style.opacity = isRet ? "0.84" : "1";
      mAmb.style.transform = `translate(-50%, -50%) scaleX(${mobileScaleX})`;

      if (mProg) {
        mProg.style.strokeDasharray = `${mLen.toFixed(2)}`;
        mProg.style.strokeDashoffset = `${(mLen * (1 - forwardFrac)).toFixed(2)}`;
      }
    }

    if (isRet !== returningRef.current) {
      returningRef.current = isRet;
      setIsReturningVisual(isRet);
    }

    // Synchronize active step seamlessly without breaking manual glide clicks
    if (!glideRef.current) {
      let nextStep = 0;
      if (!isRet) {
        nextStep = Math.min(4, Math.floor(normP + 0.42));
      } else {
        nextStep = normP - 4 < 0.72 ? 4 : 0;
      }
      if (nextStep !== activeIdxRef.current) {
        activeIdxRef.current = nextStep;
        setActiveIdx(nextStep);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      glideRef.current = null;
      progressRef.current = activeIdx;
      cycleFracRef.current = stationProgressToCycleFraction(activeIdx);
      applyPoseToDom(activeIdx);
    }
  }, [prefersReducedMotion, activeIdx, applyPoseToDom]);

  useEffect(() => {
    if (prefersReducedMotion) return;

    let rafId = 0;
    lastFrameTsRef.current = null;

    const tick = (ts: number) => {
      const prevTs = lastFrameTsRef.current ?? ts;
      const dt = Math.min(ts - prevTs, 64);
      lastFrameTsRef.current = ts;

      if (glideRef.current) {
        const g = glideRef.current;
        const u = Math.min(1, (ts - g.startTs) / CLICK_GLIDE_MS);
        const eased = 1 - Math.pow(1 - u, 3);
        const p = g.startProgress + (g.targetProgress - g.startProgress) * eased;
        progressRef.current = p;
        applyPoseToDom(p);
        if (u >= 1) {
          glideRef.current = null;
          cycleFracRef.current = stationProgressToCycleFraction(g.targetProgress);
          progressRef.current = g.targetProgress;
          applyPoseToDom(g.targetProgress);
        }
      } else if (!pausedRef.current && ts >= manualHoldUntilRef.current) {
        cycleFracRef.current = (cycleFracRef.current + dt / TOTAL_CYCLE_MS) % 1;
        const p = cycleFractionToProgress(cycleFracRef.current);
        progressRef.current = p;
        applyPoseToDom(p);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    applyPoseToDom(progressRef.current);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion, applyPoseToDom]);

  const handleSelectStage = useCallback(
    (idx: number) => {
      activeIdxRef.current = idx;
      setActiveIdx(idx);

      if (prefersReducedMotion) {
        progressRef.current = idx;
        cycleFracRef.current = stationProgressToCycleFraction(idx);
        applyPoseToDom(idx);
        return;
      }

      const now = typeof performance !== "undefined" ? performance.now() : 0;
      const startP = progressRef.current > 4 ? 0 : progressRef.current;
      manualHoldUntilRef.current = now + CLICK_GLIDE_MS + MANUAL_HOLD_MS;
      glideRef.current = {
        startProgress: startP,
        targetProgress: idx,
        startTs: now,
      };
    },
    [prefersReducedMotion, applyPoseToDom]
  );

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number, layout: "desktop" | "mobile") => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % CARE_JOURNEY_STEPS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + CARE_JOURNEY_STEPS.length) % CARE_JOURNEY_STEPS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = CARE_JOURNEY_STEPS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      handleSelectStage(nextIdx);
      const targetRefs = layout === "desktop" ? desktopTabRefs : mobileTabRefs;
      targetRefs.current[nextIdx]?.focus();
    }
  };

  const current = CARE_JOURNEY_STEPS[activeIdx];
  const ActiveIcon = current.icon;
  const isActivelyDriving = !isEffectivelyPaused;

  const inspectInteractionProps = {
    onMouseEnter: () => setIsHoverOrFocusPaused(true),
    onMouseLeave: () => setIsHoverOrFocusPaused(false),
    onFocusCapture: () => setIsHoverOrFocusPaused(true),
    onBlurCapture: (e: React.FocusEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setIsHoverOrFocusPaused(false);
      }
    },
  };

  return (
    <section
      id="care-journey"
      aria-labelledby="care-journey-heading"
      className="scroll-mt-[65px] py-12 lg:py-[clamp(14px,2vh,28px)] bg-daylight border-y border-hairline overflow-x-clip lg:min-h-[calc(100svh-65px)] flex flex-col justify-center"
    >
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 space-y-[clamp(14px,2vh,22px)]">
        {/* LEVEL 1: Compact Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-cobalt">
              The AV Care Journey
            </p>
            <h2
              id="care-journey-heading"
              className="font-serif text-[clamp(1.6rem,2.4vw,2.25rem)] font-semibold text-ink tracking-tight leading-tight"
            >
              Five clear steps from your first question to your consultation.
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center lg:flex-row lg:items-center gap-3 shrink-0">
            <p className="text-xs sm:text-sm text-slate-body max-w-sm">
              Select any stage below to see what happens and how AV Care keeps every step
              predictable.
            </p>
            {!prefersReducedMotion && (
              <button
                type="button"
                onClick={() => setIsUserPaused((prev) => !prev)}
                aria-pressed={isUserPaused}
                aria-label={isUserPaused ? "Resume care journey animation" : "Pause care journey animation"}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full bg-surface border border-hairline hover:border-slate-300 text-xs font-semibold text-slate-body hover:text-ink transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                {isUserPaused ? (
                  <>
                    <Play className="w-3 h-3 text-cobalt" />
                    <span>Resume Journey</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3 text-cobalt" />
                    <span>{isHoverOrFocusPaused ? "Paused on Inspect" : "Live Journey"}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* LEVEL 2 (DESKTOP): Compact Alternating Horizontal Zig-Zag Route */}
        <div
          className="hidden lg:block relative h-[clamp(264px,36svh,318px)] select-none"
          role="tablist"
          aria-label="Care Journey stages"
          {...inspectInteractionProps}
        >
          {/* Zig-Zag Curved SVG Track & Illuminated Progress Trail */}
          <svg
            viewBox="0 0 1000 280"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          >
            <defs>
              <linearGradient id="avZigZagGrad" x1="100" y1="0" x2="900" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1B56DB" />
                <stop offset="100%" stopColor="#0D9488" />
              </linearGradient>
            </defs>

            {/* Return Loop Path (Step 05 -> Outer Perimeter -> Step 01) */}
            <path
              ref={desktopReturnPathRef}
              d={DESKTOP_RETURN_PATH}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="2.2"
              strokeDasharray="6 6"
            />

            {/* Forward Zig-Zag Base Route */}
            <path
              ref={desktopForwardPathRef}
              d={DESKTOP_FORWARD_PATH}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Gradually Illuminated Zig-Zag Progress Trail */}
            <path
              ref={desktopProgPathRef}
              d={DESKTOP_FORWARD_PATH}
              fill="none"
              stroke="url(#avZigZagGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            <text
              x="500"
              y="262"
              textAnchor="middle"
              fill="#64748B"
              fontSize="9"
              fontWeight="600"
              letterSpacing="0.1em"
            >
              CONTINUOUS CARE JOURNEY RETURN
            </text>
          </svg>

          {/* Five Alternating Stage Cards (Top row for 01/03/05, Bottom row for 02/04) */}
          {CARE_JOURNEY_STEPS.map((step, idx) => {
            const st = DESKTOP_STATIONS[idx];
            const isActive = idx === activeIdx;
            const isCompleted = idx < activeIdx;
            const StepIcon = step.icon;
            const leftPct = 10 + idx * 20;
            const isTop = st.align === "top";

            return (
              <React.Fragment key={step.number}>
                {/* Interactive Card positioned clear of the curve */}
                <button
                  ref={(el) => {
                    desktopTabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls="care-journey-panel"
                  id={`care-step-tab-${step.number}`}
                  onClick={() => handleSelectStage(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx, "desktop")}
                  style={{
                    left: `${leftPct}%`,
                    top: isTop ? "0%" : "66%",
                  }}
                  className={`absolute -translate-x-1/2 w-[18.4%] text-left px-3 py-2 xl:p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1 min-h-[64px] xl:min-h-[72px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                    isActive
                      ? "bg-surface border-cobalt shadow-sm ring-2 ring-cobalt/15"
                      : "bg-surface/95 border-hairline hover:bg-surface hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        isActive
                          ? "bg-cobalt text-white"
                          : isCompleted
                          ? "bg-sage-tint text-sage-teal border border-sage-teal/25"
                          : "bg-daylight text-slate-body border border-hairline"
                      }`}
                    >
                      {step.number}
                    </span>
                    <StepIcon
                      className={`w-3.5 h-3.5 ${isActive ? "text-cobalt" : "text-slate-body"}`}
                    />
                  </div>
                  <div>
                    <p className="text-[12.5px] xl:text-[13px] font-bold text-ink leading-tight">
                      {step.title}
                    </p>
                    <p className="text-[11px] text-slate-body mt-0.5 leading-tight">
                      {step.shortLabel}
                    </p>
                  </div>
                </button>

                {/* Numbered Station Node directly on the zig-zag curve */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => handleSelectStage(idx)}
                  style={{
                    left: `${(st.x / 10).toFixed(2)}%`,
                    top: `${((st.y / 280) * 100).toFixed(2)}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center cursor-pointer"
                >
                  {isActive && !prefersReducedMotion && (
                    <span className="absolute w-8 h-8 rounded-full bg-cobalt/15 animate-av-halo" />
                  )}
                  <span
                    className={`relative w-6 h-6 xl:w-7 xl:h-7 rounded-full border-2 flex items-center justify-center font-mono text-[10px] font-bold transition-all duration-300 ${
                      isActive
                        ? "bg-cobalt border-white text-white shadow-sm scale-110"
                        : isCompleted
                        ? "bg-sage-teal border-white text-white"
                        : "bg-surface border-slate-300 text-slate-body"
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : step.number}
                  </span>
                </button>
              </React.Fragment>
            );
          })}

          {/* Custom AV Care Ambulance following the Zig-Zag SVG Path */}
          <div
            ref={desktopAmbRef}
            aria-hidden="true"
            style={{
              left: "10%",
              top: `${((92 / 280) * 100).toFixed(3)}%`,
              transform: "translate(-50%, -62%) scaleX(1) rotate(0deg)",
            }}
            className="absolute z-20 pointer-events-none will-change-transform"
          >
            <AmbulanceIllustration
              className="w-[70px] h-[35px] xl:w-[76px] xl:h-[38px] drop-shadow-sm"
              isMoving={isActivelyDriving}
              isReturning={isReturningVisual}
            />
          </div>
        </div>

        {/* MOBILE / TABLET: Alternating Vertical Zig-Zag (01 Right -> 02 Left -> 03 Right -> 04 Left -> 05 Right) */}
        <div
          className="lg:hidden relative"
          role="tablist"
          aria-label="Care Journey stages"
          {...inspectInteractionProps}
        >
          {/* Vertical Zig-Zag SVG Path in Open Alternating Lanes */}
          <svg
            viewBox="0 0 360 576"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          >
            <defs>
              <linearGradient id="avMobileZigGrad" x1="0" y1="40" x2="0" y2="536" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1B56DB" />
                <stop offset="100%" stopColor="#0D9488" />
              </linearGradient>
            </defs>

            <path
              ref={mobileForwardPathRef}
              d={MOBILE_FORWARD_PATH}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="3.5"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            <path
              ref={mobileProgPathRef}
              d={MOBILE_FORWARD_PATH}
              fill="none"
              stroke="url(#avMobileZigGrad)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          {/* Five Vertical Alternating Rows with 44px Open Corridors Between Cards */}
          <div className="relative z-10 space-y-11">
            {CARE_JOURNEY_STEPS.map((step, idx) => {
              const st = MOBILE_STATIONS[idx];
              const isActive = idx === activeIdx;
              const isCompleted = idx < activeIdx;
              const StepIcon = step.icon;
              const isLeftCard = st.side === "left-card";

              return (
                <div key={step.number} className="relative flex items-center min-h-[80px]">
                  <button
                    ref={(el) => {
                      mobileTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="care-journey-panel"
                    onClick={() => handleSelectStage(idx)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx, "mobile")}
                    className={`w-[72%] text-left h-[80px] p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                      isLeftCard ? "mr-auto" : "ml-auto"
                    } ${
                      isActive
                        ? "bg-surface border-cobalt shadow-sm ring-2 ring-cobalt/15"
                        : "bg-surface/95 border-hairline hover:bg-surface"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                            isActive
                              ? "bg-cobalt text-white"
                              : isCompleted
                              ? "bg-sage-tint text-sage-teal border border-sage-teal/25"
                              : "bg-daylight text-slate-body border border-hairline"
                          }`}
                        >
                          {step.number}
                        </span>
                        <p className="text-[13px] sm:text-sm font-bold text-ink leading-tight">
                          {step.title}
                        </p>
                      </div>
                      <p className="text-xs text-slate-body mt-1 leading-snug">{step.shortLabel}</p>
                    </div>
                    <StepIcon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-cobalt" : "text-slate-body"
                      }`}
                    />
                  </button>

                  {/* Opposite-margin numbered zig-zag station node */}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => handleSelectStage(idx)}
                    style={{
                      left: `${((st.x / 360) * 100).toFixed(2)}%`,
                    }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center font-mono text-[10px] font-bold transition-all ${
                        isActive
                          ? "bg-cobalt border-white text-white shadow-sm scale-110"
                          : isCompleted
                          ? "bg-sage-teal border-white text-white"
                          : "bg-surface border-slate-300 text-slate-body"
                      }`}
                    >
                      {isCompleted ? <Check className="w-3 h-3" /> : step.number}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Mobile Moving Ambulance on Zig-Zag Route */}
          <div
            ref={mobileAmbRef}
            aria-hidden="true"
            style={{
              left: `${((316 / 360) * 100).toFixed(3)}%`,
              top: `${((40 / 576) * 100).toFixed(3)}%`,
              transform: "translate(-50%, -50%) scaleX(1)",
            }}
            className="absolute z-20 pointer-events-none will-change-transform bg-surface/95 border border-hairline rounded-full px-1 py-0.5 shadow-sm"
          >
            <AmbulanceIllustration
              className="w-10 h-5"
              isMoving={isActivelyDriving}
              isReturning={isReturningVisual}
            />
          </div>
        </div>

        {/* LEVEL 3: Dynamic Rectangular Information Panel directly visible below route */}
        <div
          id="care-journey-panel"
          role="tabpanel"
          aria-labelledby={`care-step-tab-${current.number}`}
          {...inspectInteractionProps}
          className="bg-surface border border-hairline rounded-2xl p-5 xl:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-center shadow-xs lg:min-h-[168px]"
        >
          <div key={current.number} className="av-panel-enter lg:col-span-8 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-cobalt">
              <ActiveIcon className="w-4 h-4" />
              <span>
                Step {current.number} &mdash; {current.title}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-ink tracking-tight">
              {current.headline}
            </h3>
            <p className="text-sm text-slate-body leading-relaxed">
              {current.description}
            </p>
          </div>

          <div className="lg:col-span-4 bg-daylight border border-hairline rounded-xl p-4 space-y-2.5">
            <div key={`exp-${current.number}`} className="av-panel-enter">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cobalt">
                What to expect next
              </p>
              <p className="text-xs sm:text-sm text-ink mt-1 leading-relaxed">
                {current.whatToExpect}
              </p>
            </div>
            <Link
              href={current.ctaHref}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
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
