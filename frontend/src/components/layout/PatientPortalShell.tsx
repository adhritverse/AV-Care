"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, CalendarPlus, FileText, Home, User, LogOut } from "lucide-react";
import RoleGuard from "@/components/auth/RoleGuard";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";

const PATIENT_TABS = [
  { label: "Home", href: "/patient/dashboard", icon: Home },
  { label: "Book Visit", href: "/appointments/book", icon: CalendarPlus },
  { label: "My Appointments", href: "/patient/appointments", icon: Calendar },
  { label: "Medical Records", href: "/patient/medical-records", icon: FileText },
  { label: "My Profile", href: "/patient/profile", icon: User },
];

export default function PatientPortalShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { profile, isLoggingOut, logout } = useAuthSession();

  return (
    <RoleGuard allowedRoles={["PATIENT"]}>
      <div className="min-h-[100dvh] bg-[#F7F9FB] flex flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Top Patient Header */}
        <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <Link href="/" className="flex items-center gap-2 shrink-0">
                <span className="w-7 h-7 rounded-lg bg-[#0F1F2E] text-white flex items-center justify-center relative">
                  <span className="w-3 h-0.5 bg-white rounded-full absolute" />
                  <span className="w-0.5 h-3 bg-[#0D9488] rounded-full absolute" />
                </span>
                <span className="font-bold text-base text-[#0F1F2E] whitespace-nowrap">
                  AV <span className="text-[#1B56DB]">Care</span>
                </span>
              </Link>
              <span className="hidden sm:inline-block h-4 w-px bg-[#E2E8F0]" />
              <span className="hidden sm:inline-block text-xs font-semibold text-[#0D9488] bg-[#F0FDFA] px-2.5 py-1 rounded-full">
                Patient Portal
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-semibold text-[#0F1F2E] hidden sm:inline">
                {profile?.name}
              </span>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void logout()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#64748B] hover:text-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </div>

          {/* Desktop Sub-navigation Rail */}
          <div className="hidden md:block border-t border-[#E2E8F0] bg-white">
            <nav
              aria-label="Patient Portal Navigation"
              className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto"
            >
              {PATIENT_TABS.map((tab) => {
                const Icon = tab.icon;
                const active =
                  pathname === tab.href ||
                  (tab.href !== "/patient/dashboard" && pathname.startsWith(tab.href));
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`inline-flex items-center gap-2 px-3.5 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                      active
                        ? "border-[#1B56DB] text-[#1B56DB]"
                        : "border-transparent text-[#64748B] hover:text-[#0F1F2E]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E] tracking-tight">
                {title}
              </h1>
              {subtitle && <p className="text-sm text-[#64748B] mt-1">{subtitle}</p>}
            </div>
          </div>
          {children}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile Patient Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-5 min-h-[4rem] pb-[env(safe-area-inset-bottom)]"
        >
          {PATIENT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href ||
              (tab.href !== "/patient/dashboard" && pathname.startsWith(tab.href));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                  active ? "text-[#1B56DB]" : "text-[#64748B]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[64px]">{tab.label.split(" ")[0]}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </RoleGuard>
  );
}
