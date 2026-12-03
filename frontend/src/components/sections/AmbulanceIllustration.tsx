"use client";

import React, { useId } from "react";

interface AmbulanceIllustrationProps {
  className?: string;
  isMoving?: boolean;
  isReturning?: boolean;
}

/**
 * Custom modern side-view AV Care medical ambulance illustration.
 * Uses clean brand surfaces (#FFFFFF, #0F1F2E, #1B56DB, #0D9488, #DC2626)
 * with wheel rotation and subtle emergency beacon pulse while in motion.
 */
export default function AmbulanceIllustration({
  className = "w-20 h-10",
  isMoving = false,
  isReturning = false,
}: AmbulanceIllustrationProps) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `avAmbBody_${uid}`;
  const glassGradId = `avAmbGlass_${uid}`;
  const beamGradId = `avAmbBeam_${uid}`;

  return (
    <svg
      viewBox="0 0 116 58"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="12" y1="12" x2="12" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={glassGradId} x1="69" y1="14" x2="90" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.86" />
          <stop offset="60%" stopColor="#3B82F6" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={beamGradId} x1="103" y1="34" x2="116" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle contact ground shadow */}
      <ellipse cx="57" cy="52" rx="45" ry="3.2" fill="#0F1F2E" opacity="0.13" />

      {/* Subtle forward headlight glow when driving */}
      {isMoving && !isReturning && (
        <path
          d="M103 31.5 L115.5 28.5 L115.5 39 L103 36 Z"
          fill={`url(#${beamGradId})`}
          className="av-amb-beam"
        />
      )}

      {/* Roof dual-tone medical lightbar */}
      <g>
        {isMoving && (
          <ellipse
            cx="59"
            cy="9"
            rx="11"
            ry="4.5"
            fill={isReturning ? "#0D9488" : "#1B56DB"}
            opacity="0.22"
            className="av-amb-beacon"
          />
        )}
        <rect x="50" y="8" width="18" height="4" rx="2" fill="#0F1F2E" />
        <rect x="51" y="7.5" width="7.5" height="3.5" rx="1.5" fill="#1B56DB" />
        <rect x="59.5" y="7.5" width="7.5" height="3.5" rx="1.5" fill="#DC2626" />
      </g>

      {/* Main ambulance body silhouette */}
      <path
        d="M12 16 C12 13.2 14.2 11 17 11 H66.5 C69.2 11 71.8 12.2 73.6 14.3 L85.5 24.5 L99.2 26.8 C102.2 27.3 104 29.8 104 32.8 V40.5 C104 42.2 102.7 43.5 101 43.5 H93.5 C93.5 37.8 89 33.4 83.4 33.4 C77.8 33.4 73.3 37.8 73.3 43.5 H40.5 C40.5 37.8 36 33.4 30.4 33.4 C24.8 33.4 20.3 37.8 20.3 43.5 H14 C12.8 43.5 12 42.6 12 41.4 V16 Z"
        fill={`url(#${bodyGradId})`}
        stroke="#0F1F2E"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Cab & patient compartment divider */}
      <line x1="66" y1="11.5" x2="66" y2="43" stroke="#CBD5E1" strokeWidth="1" />

      {/* Lower brand livery stripes (Cobalt + Sage Teal) */}
      <path d="M12.8 33.5 H66 V36.5 H12.8 Z" fill="#1B56DB" />
      <path d="M12.8 36.8 H66 V38.5 H12.8 Z" fill="#0D9488" />
      <path d="M66 33.5 H75.5 C77.8 32.4 80.5 31.8 83.4 31.8 C86.7 31.8 89.7 32.8 92 34.5 H103.3 V36.5 H92.5 C89.9 33.8 86.8 32.5 83.4 32.5 C79.5 32.5 76.2 34 73.8 36.5 H66 V33.5 Z" fill="#1B56DB" />

      {/* Panoramic cab windshield & side window */}
      <path
        d="M69 14.5 L83.5 24.5 H69 V14.5 Z"
        fill={`url(#${glassGradId})`}
        stroke="#0F1F2E"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <rect
        x="52"
        y="15.5"
        width="10.5"
        height="8.5"
        rx="1.8"
        fill={`url(#${glassGradId})`}
        stroke="#0F1F2E"
        strokeWidth="1.1"
      />
      {/* Window subtle reflection */}
      <line x1="71.5" y1="17.2" x2="77.2" y2="22.8" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.65" strokeLinecap="round" />

      {/* Side mirror & door handle */}
      <rect x="82.5" y="22.5" width="3.5" height="4.5" rx="1" fill="#0F1F2E" />
      <rect x="69" y="28.5" width="4.2" height="1.5" rx="0.75" fill="#475569" />

      {/* Medical cross emblem centered on white side box */}
      <g>
        <circle cx="33" cy="23" r="8.2" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="31.1" y="17.6" width="3.8" height="10.8" rx="0.9" fill="#DC2626" />
        <rect x="27.6" y="21.1" width="10.8" height="3.8" rx="0.9" fill="#DC2626" />
      </g>

      {/* Rear taillight & front headlight + bumper accents */}
      <rect x="11.2" y="29" width="2.2" height="4.8" rx="0.9" fill="#DC2626" />
      <rect x="101.6" y="30.5" width="2.8" height="4.2" rx="1" fill="#FEF08A" stroke="#D97706" strokeWidth="0.6" />
      <rect x="10.5" y="40.5" width="5" height="2.8" rx="1" fill="#334155" />
      <rect x="98.5" y="40.5" width="6.2" height="2.8" rx="1" fill="#334155" />

      {/* Rear wheel */}
      <g>
        <circle cx="30.4" cy="43.5" r="7.4" fill="#0F1F2E" />
        <circle cx="30.4" cy="43.5" r="4.3" fill="#E2E8F0" />
        <g className={isMoving ? "av-amb-wheel" : ""}>
          <circle cx="30.4" cy="43.5" r="1.5" fill="#0F1F2E" />
          <line x1="30.4" y1="39.6" x2="30.4" y2="47.4" stroke="#64748B" strokeWidth="1.1" />
          <line x1="26.5" y1="43.5" x2="34.3" y2="43.5" stroke="#64748B" strokeWidth="1.1" />
        </g>
      </g>

      {/* Front wheel */}
      <g>
        <circle cx="83.4" cy="43.5" r="7.4" fill="#0F1F2E" />
        <circle cx="83.4" cy="43.5" r="4.3" fill="#E2E8F0" />
        <g className={isMoving ? "av-amb-wheel" : ""}>
          <circle cx="83.4" cy="43.5" r="1.5" fill="#0F1F2E" />
          <line x1="83.4" y1="39.6" x2="83.4" y2="47.4" stroke="#64748B" strokeWidth="1.1" />
          <line x1="79.5" y1="43.5" x2="87.3" y2="43.5" stroke="#64748B" strokeWidth="1.1" />
        </g>
      </g>
    </svg>
  );
}
