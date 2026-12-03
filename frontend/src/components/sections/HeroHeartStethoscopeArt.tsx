"use client";

import React from "react";

interface HeroHeartStethoscopeArtProps {
  className?: string;
}

/**
 * Custom editorial heart & stethoscope line-art motif crafted for AV Care Hero.
 * Restrained clinical strokes on warm cream surface without glassmorphism or heavy gradients.
 */
export default function HeroHeartStethoscopeArt({
  className = "w-36 h-24",
}: HeroHeartStethoscopeArtProps) {
  return (
    <svg
      viewBox="0 0 180 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Subtle warm editorial halo behind heart */}
      <circle cx="88" cy="62" r="46" fill="#F2EFE9" />
      <circle cx="88" cy="62" r="46" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 4" />

      {/* Stethoscope binaural arc & tubing curving gracefully beneath the heart */}
      <path
        d="M 38 22 V 42 C 38 68, 52 84, 70 84 C 88 84, 96 68, 96 42 V 22"
        stroke="#0F1F2E"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Eartips */}
      <circle cx="38" cy="20" r="3" fill="#0F1F2E" />
      <circle cx="96" cy="20" r="3" fill="#0F1F2E" />

      {/* Flexible cobalt acoustic tube sweeping right toward chestpiece */}
      <path
        d="M 67 84 V 96 C 67 110, 82 117, 108 117 C 132 117, 147 104, 147 84 C 147 72, 140 64, 132 62"
        stroke="#1B56DB"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Restrained editorial heart centered cleanly */}
      <path
        d="M 88 84 C 88 84, 57 65, 57 44.5 C 57 34.5, 65 27.5, 74.5 27.5 C 80.8 27.5, 85.4 31, 88 35.6 C 90.6 31, 95.2 27.5, 101.5 27.5 C 111 27.5, 119 34.5, 119 44.5 C 119 65, 88 84, 88 84 Z"
        fill="#FFFFFF"
        stroke="#B91C1C"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Clean single clinical ECG pulse line inside heart */}
      <path
        d="M 65 51 H 75 L 80 41 L 86 60 L 92 45 L 96 51 H 111"
        stroke="#1B56DB"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Stethoscope diaphragm chestpiece */}
      <g>
        <circle cx="132" cy="60" r="11" fill="#FFFFFF" stroke="#0F1F2E" strokeWidth="1.8" />
        <circle cx="132" cy="60" r="6.2" fill="#EFF4FF" stroke="#1B56DB" strokeWidth="1.3" />
        <circle cx="132" cy="60" r="2" fill="#0D9488" />
      </g>
    </svg>
  );
}
