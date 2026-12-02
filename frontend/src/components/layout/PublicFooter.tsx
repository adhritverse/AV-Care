import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";

export default function PublicFooter() {
  return (
    <footer className="bg-[#0F1F2E] text-white border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-white text-[#0F1F2E] flex items-center justify-center relative">
              <span className="w-3.5 h-0.5 bg-[#0F1F2E] rounded-full absolute" />
              <span className="w-0.5 h-3.5 bg-[#0D9488] rounded-full absolute" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              AV <span className="text-[#60A5FA]">Care</span>
            </span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
            Calm, human-centered healthcare coordination connecting patients, doctors, and
            hospital administration with full accountability.
          </p>
          <p className="text-xs text-slate-400">
            {HOSPITAL_INFO.operator} &bull; {HOSPITAL_INFO.campusName}
          </p>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Care Guide
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li><Link href="/departments" className="hover:text-white">Departments</Link></li>
            <li><Link href="/doctors" className="hover:text-white">Find a Doctor</Link></li>
            <li><Link href="/packages" className="hover:text-white">Health Packages</Link></li>
            <li><Link href="/about" className="hover:text-white">About AV Care</Link></li>
            <li><Link href="/faq" className="hover:text-white">Common Questions</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Account & Access
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li><Link href="/sign-in" className="hover:text-white">Sign In</Link></li>
            <li><Link href="/sign-up" className="hover:text-white">Patient Registration</Link></li>
            <li><Link href="/dashboard" className="hover:text-white">My Dashboard</Link></li>
            <li><Link href="/appointments/book" className="hover:text-white">Book an Appointment</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Desk</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Campus Contact
          </h3>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
              <span>{HOSPITAL_INFO.addressLine1}, {HOSPITAL_INFO.addressLine2}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#0D9488] shrink-0" />
              <a href={HOSPITAL_INFO.phoneHref} className="hover:text-white">
                {HOSPITAL_INFO.phoneDisplay}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#0D9488] shrink-0" />
              <a href={`mailto:${HOSPITAL_INFO.email}`} className="hover:text-white">
                {HOSPITAL_INFO.email}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>&copy; {new Date().getFullYear()} AV Care by VyorAI.</span>
          <span>Role-verified clinical and operational healthcare platform.</span>
        </div>
      </div>
    </footer>
  );
}
