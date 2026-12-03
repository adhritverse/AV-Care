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
  const { isSignedIn, isLoggingOut, profile, logout } = useAuthSession();
  const roleDashboardHref = profile ? getDashboardPathForRole(profile.role) : "/dashboard";

  return (
    <header className="sticky top-0 z-40 w-full bg-surface/95 backdrop-blur-md border-b border-hairline">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 min-h-[44px] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
        >
          <span className="w-8 h-8 rounded-lg bg-ink text-white flex items-center justify-center relative">
            <span className="w-3.5 h-0.5 bg-white rounded-full absolute" />
            <span className="w-0.5 h-3.5 bg-sage-teal rounded-full absolute" />
          </span>
          <span className="text-lg font-bold tracking-tight text-ink whitespace-nowrap">
            AV <span className="text-cobalt">Care</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          {PUBLIC_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${
                  active
                    ? "text-cobalt bg-cobalt-tint font-semibold"
                    : "text-slate-body hover:text-ink hover:bg-daylight active:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <a
            href={HOSPITAL_INFO.phoneHref}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold text-danger bg-danger-tint border border-red-200 hover:bg-red-100/80 active:bg-red-200/70 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
            title="24/7 Urgent Triage Desk"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>Triage Desk</span>
          </a>

          {isSignedIn ? (
            <>
              <Link
                href={roleDashboardHref}
                className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-lg border border-hairline bg-surface hover:bg-daylight active:bg-slate-100 text-xs font-semibold text-ink whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                My Workspace
              </Link>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold text-slate-body hover:text-danger hover:bg-danger-tint active:bg-red-100/70 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-lg border border-hairline bg-surface hover:bg-daylight active:bg-slate-100 text-xs font-semibold text-ink whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex items-center min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold text-cobalt hover:bg-cobalt-tint active:bg-blue-100/70 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
              >
                Patient Sign Up
              </Link>
            </>
          )}

          <Link
            href={isSignedIn ? "/appointments/book" : "/sign-in"}
            className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-lg bg-cobalt hover:bg-cobalt-dark active:bg-cobalt-dark text-white text-sm font-semibold whitespace-nowrap shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
          >
            Book Appointment
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-hairline text-ink hover:bg-daylight active:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-surface border-t border-hairline px-4 py-4 space-y-2">
          {PUBLIC_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                  active
                    ? "text-cobalt bg-cobalt-tint font-semibold"
                    : "text-slate-body hover:bg-daylight hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 border-t border-hairline space-y-2.5">
            <a
              href={HOSPITAL_INFO.phoneHref}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-lg bg-danger-tint border border-red-200 text-xs font-semibold text-danger hover:bg-red-100/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
            >
              <span className="inline-flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0" />
                <span>24/7 Urgent Triage Desk</span>
              </span>
              <span className="font-mono font-bold">{HOSPITAL_INFO.phoneDisplay}</span>
            </a>
            {isSignedIn ? (
              <>
                <Link
                  href={roleDashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center min-h-[44px] py-2.5 rounded-lg border border-hairline text-sm font-semibold text-ink hover:bg-daylight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                >
                  Open My Workspace
                </Link>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="w-full min-h-[44px] py-2.5 rounded-lg border border-hairline text-sm font-semibold text-slate-body hover:text-danger hover:bg-danger-tint disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                >
                  {isLoggingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/sign-in"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center min-h-[44px] py-2.5 rounded-lg border border-hairline text-sm font-semibold text-ink hover:bg-daylight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center min-h-[44px] py-2.5 rounded-lg border border-hairline text-sm font-semibold text-cobalt hover:bg-cobalt-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                >
                  Sign Up
                </Link>
              </div>
            )}
            <Link
              href={isSignedIn ? "/appointments/book" : "/sign-in"}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center min-h-[44px] py-2.5 rounded-lg bg-cobalt hover:bg-cobalt-dark text-white text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              Book Appointment
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
