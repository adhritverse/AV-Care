"use client";

import React, { useState } from "react";
import { Phone, AlertCircle, X, Clock } from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";

export default function FloatingEmergency() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-6 z-40 flex flex-col items-start max-w-[calc(100vw-2rem)]">
      {isOpen && (
        <div
          role="dialog"
          aria-label="24/7 Emergency Desk"
          className="mb-3 w-72 max-w-[calc(100vw-2rem)] bg-surface rounded-2xl shadow-lg border border-red-200 p-4"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-hairline">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-danger" />
              <span className="font-semibold text-sm text-ink">24/7 Emergency Desk</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-lg text-slate-body hover:bg-daylight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt cursor-pointer"
              aria-label="Close emergency panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="pt-3 space-y-3">
            <a
              href={HOSPITAL_INFO.phoneHref}
              className="flex items-center justify-between min-h-[44px] p-2.5 rounded-xl bg-danger-tint hover:bg-red-100/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
            >
              <div>
                <span className="text-[11px] font-medium text-slate-body block">Urgent Triage &amp; Ambulance</span>
                <span className="font-mono font-bold text-sm text-danger">
                  {HOSPITAL_INFO.phoneDisplay}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-danger text-white">
                <Phone className="w-3.5 h-3.5" />
              </div>
            </a>
            <div className="flex items-center gap-2 text-xs text-slate-body">
              <Clock className="w-3.5 h-3.5 text-cobalt shrink-0" />
              <span>{HOSPITAL_INFO.hours.emergency}</span>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] w-11 sm:w-auto px-0 sm:px-4 py-2.5 rounded-full bg-danger hover:bg-red-800 active:scale-[0.98] text-white text-xs font-semibold shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
        aria-label="Toggle emergency contact"
      >
        <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
        <span className="hidden sm:inline">Emergency 24/7</span>
      </button>
    </div>
  );
}
