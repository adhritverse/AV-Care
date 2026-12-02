"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Phone, LogOut } from "lucide-react";
import { HOSPITAL_INFO } from "@/constants/hospitalData";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";

const PUBLIC_NAV = [
  { label: "Departments", href: "/departments" },
  { label: "Doctors", href: "/doctors" },
  { label: "Packages", href: "/packages" },
  { label: "About", href: "/about" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
];

export default function PublicNavbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isSignedIn, profile, logout } = useAuthSession();
  const roleDashboardHref = profile ? getDashboardPathForRole(profile.role) : "/dashboard";

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B56DB]"
        >
          <span className="w-8 h-8 rounded-lg bg-[#0F1F2E] text-white flex items-center justify-center relative">
            <span className="w-3.5 h-0.5 bg-white rounded-full absolute" />
            <span className="w-0.5 h-3.5 bg-[#0D9488] rounded-full absolute" />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#0F1F2E] whitespace-nowrap">
            AV <span className="text-[#1B56DB]">Care</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          {PUBLIC_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "text-[#1B56DB] bg-[#EFF4FF]"
                    : "text-[#334155] hover:text-[#0F1F2E] hover:bg-[#F7F9FB]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <a
            href={HOSPITAL_INFO.phoneHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-red-100/70 whitespace-nowrap transition-colors"
            title="24/7 Urgent Triage Desk"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Triage Desk</span>
          </a>

          {isSignedIn ? (
            <>
              <Link
                href={roleDashboardHref}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] text-xs font-semibold text-[#0F1F2E] whitespace-nowrap transition-colors"
              >
                My Workspace
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] text-xs font-semibold text-[#0F1F2E] whitespace-nowrap transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="px-3 py-2 rounded-lg text-xs font-semibold text-[#1B56DB] hover:bg-[#EFF4FF] whitespace-nowrap transition-colors"
              >
                Patient Sign Up
              </Link>
            </>
          )}

          <Link
            href={isSignedIn ? "/appointments/book" : "/sign-in"}
            className="px-4 py-2 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-sm font-semibold whitespace-nowrap transition-colors"
          >
            Book Appointment
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#0F1F2E] cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-[#E2E8F0] px-4 py-4 space-y-2">
          {PUBLIC_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-[#334155] hover:bg-[#F7F9FB]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
            {isSignedIn ? (
              <>
                <Link
                  href={roleDashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="block text-center py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#0F1F2E]"
                >
                  Open My Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="w-full py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#B91C1C]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/sign-in"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#0F1F2E]"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#1B56DB]"
                >
                  Sign Up
                </Link>
              </div>
            )}
            <Link
              href={isSignedIn ? "/appointments/book" : "/sign-in"}
              onClick={() => setMobileOpen(false)}
              className="block text-center py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold"
            >
              Book Appointment
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
