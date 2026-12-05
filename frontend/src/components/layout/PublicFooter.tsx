"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, MapPin, Phone } from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";

const FOOTER_ROUTES = [
  "/departments",
  "/doctors",
  "/packages",
  "/about",
  "/faq",
  "/contact",
];

export default function PublicFooter() {
  const pathname = usePathname();
  const showFooter = FOOTER_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (!showFooter) return null;

  return (
    <footer className="bg-ink text-white border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-surface text-ink flex items-center justify-center relative">
              <span className="w-3.5 h-0.5 bg-ink rounded-full absolute" />
              <span className="w-0.5 h-3.5 bg-sage-teal rounded-full absolute" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              AV <span className="text-[#60A5FA]">Care</span>
            </span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed max-w-sm">
            Calm, human-centered healthcare coordination connecting patients, doctors, and
            hospital administration with full accountability.
          </p>
          <p className="text-xs text-slate-300">
            {HOSPITAL_INFO.operator} &bull; {HOSPITAL_INFO.campusName}
          </p>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Care Guide
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-200">
            <li>
              <Link
                href="/departments"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Departments
              </Link>
            </li>
            <li>
              <Link
                href="/doctors"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Find a Doctor
              </Link>
            </li>
            <li>
              <Link
                href="/packages"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Health Packages
              </Link>
            </li>
            <li>
              <Link
                href="/about"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                About AV Care
              </Link>
            </li>
            <li>
              <Link
                href="/faq"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Common Questions
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Account &amp; Access
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-200">
            <li>
              <Link
                href="/sign-in"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Sign In
              </Link>
            </li>
            <li>
              <Link
                href="/sign-up"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Patient Registration
              </Link>
            </li>
            <li>
              <Link
                href="/dashboard"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                My Dashboard
              </Link>
            </li>
            <li>
              <Link
                href="/appointments/book"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Book an Appointment
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="inline-flex items-center min-h-[36px] py-1 hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Contact Desk
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Campus Contact
          </h3>
          <ul className="space-y-3 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-sage-teal shrink-0 mt-0.5" />
              <span>{HOSPITAL_INFO.addressLine1}, {HOSPITAL_INFO.addressLine2}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-sage-teal shrink-0" />
              <a
                href={HOSPITAL_INFO.phoneHref}
                className="inline-flex items-center min-h-[36px] hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                {HOSPITAL_INFO.phoneDisplay}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-sage-teal shrink-0" />
              <a
                href={`mailto:${HOSPITAL_INFO.email}`}
                className="inline-flex items-center min-h-[36px] hover:text-white hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                {HOSPITAL_INFO.email}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 pt-5 pb-20 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-300">
          <span>&copy; {new Date().getFullYear()} AV Care by VyorAI.</span>
          <span>Role-verified clinical and operational healthcare platform.</span>
        </div>
      </div>
    </footer>
  );
}
