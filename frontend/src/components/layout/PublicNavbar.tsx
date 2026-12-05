"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Phone, LogOut, User, CalendarPlus, LayoutDashboard, LogIn, UserPlus } from "lucide-react";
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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const { isSignedIn, isLoggingOut, profile, logout } = useAuthSession();
  const roleDashboardHref = profile ? getDashboardPathForRole(profile.role) : "/dashboard";

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen && !profileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setProfileOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (profileOpen && profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileOpen, profileOpen]);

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
                aria-current={active ? "page" : undefined}
                className={`h-9 inline-flex items-center px-3 rounded-lg text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${active
                  ? "text-cobalt bg-cobalt-tint font-semibold"
                  : "text-slate-body hover:text-ink hover:bg-daylight active:bg-slate-100"
                  }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div ref={profileMenuRef} className="hidden lg:flex items-center relative shrink-0">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="Open account and quick actions menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className={`w-10 h-10 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 ${profileOpen
              ? "border-cobalt bg-cobalt-tint text-cobalt"
              : "border-hairline bg-surface text-ink hover:bg-daylight active:bg-slate-100"
              }`}
          >
            <User className="w-4.5 h-4.5" />
          </button>

          {profileOpen && (
            <div
              role="menu"
              aria-label="Quick actions"
              className="absolute right-0 top-12 w-60 rounded-xl border border-hairline bg-surface shadow-[0_12px_32px_rgb(0,0,0,0.08)] p-1.5 z-50"
            >
              <Link
                href={isSignedIn ? "/appointments/book" : "/sign-in"}
                role="menuitem"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-white bg-cobalt hover:bg-cobalt-dark transition-colors"
              >
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span>Book Appointment</span>
              </Link>

              <div className="my-1.5 border-t border-hairline" />

              {isSignedIn ? (
                <Link
                  href={roleDashboardHref}
                  role="menuitem"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-ink hover:bg-daylight transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0 text-slate-body" />
                  <span>My Workspace</span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/sign-in"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-ink hover:bg-daylight transition-colors"
                  >
                    <LogIn className="w-4 h-4 shrink-0 text-slate-body" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href="/sign-up"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-cobalt hover:bg-cobalt-tint transition-colors"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Sign Up</span>
                  </Link>
                </>
              )}

              <a
                href={HOSPITAL_INFO.phoneHref}
                role="menuitem"
                onClick={() => setProfileOpen(false)}
                className="flex items-center justify-between w-full px-3 py-2 rounded-lg text-xs font-semibold text-danger hover:bg-danger-tint transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>Triage Desk</span>
                </span>
                <span className="font-mono text-[11px]">{HOSPITAL_INFO.phoneDisplay}</span>
              </a>

              {isSignedIn && (
                <>
                  <div className="my-1.5 border-t border-hairline" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isLoggingOut}
                    onClick={() => {
                      setProfileOpen(false);
                      void logout();
                    }}
                    className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-body hover:text-danger hover:bg-danger-tint disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
                  </button>
                </>
              )}
            </div>
          )}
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
        <div className="lg:hidden bg-surface border-t border-hairline px-4 py-4 space-y-2 max-h-[calc(100dvh-4rem)] overflow-y-auto">
          {PUBLIC_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${active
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
