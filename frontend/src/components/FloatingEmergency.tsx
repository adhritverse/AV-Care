"use client";

import React, { useState } from "react";
import { Phone, AlertCircle, X, Clock } from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";

export default function FloatingEmergency() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-5 left-5 z-40 flex flex-col items-start">
      {isOpen && (
        <div className="mb-3 w-72 bg-white rounded-2xl shadow-lg border border-red-200 p-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DC2626]" />
              <span className="font-semibold text-sm text-[#0A192F]">24/7 Emergency Desk</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-[#64748B] hover:bg-slate-100 cursor-pointer"
              aria-label="Close emergency panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="pt-3 space-y-3">
            <a
              href={HOSPITAL_INFO.phoneHref}
              className="flex items-center justify-between p-2.5 rounded-xl bg-red-50 hover:bg-red-100/70 transition-colors"
            >
              <div>
                <span className="text-[11px] font-medium text-[#64748B] block">Urgent Triage & Ambulance</span>
                <span className="font-mono font-bold text-sm text-[#DC2626]">
                  {HOSPITAL_INFO.phoneDisplay}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-[#DC2626] text-white">
                <Phone className="w-3.5 h-3.5" />
              </div>
            </a>
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <Clock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>{HOSPITAL_INFO.hours.emergency}</span>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold shadow-md transition-colors cursor-pointer"
        aria-label="Toggle emergency contact"
      >
        <Phone className="w-3.5 h-3.5" />
        <span>Emergency 24/7</span>
      </button>
    </div>
  );
}
