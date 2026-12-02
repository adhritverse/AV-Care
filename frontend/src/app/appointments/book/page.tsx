import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PublicNavbar from "@/components/layout/PublicNavbar";
import PublicFooter from "@/components/layout/PublicFooter";
import RoleGuard from "@/components/auth/RoleGuard";
import SevenStepBookingFlow from "@/features/appointments/SevenStepBookingFlow";

export default function BookAppointmentPage() {
  return (
    <RoleGuard allowedRoles={["PATIENT", "ADMIN", "SUPER_ADMIN"]}>
      <div className="min-h-screen bg-[#F7F9FB] flex flex-col">
        <PublicNavbar />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="space-y-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B56DB] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to My Dashboard</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E] tracking-tight">
              Book an Appointment
            </h1>
            <p className="text-sm text-[#64748B]">
              Follow seven steps to select a clinical department, specialist, date, and open time
              slot.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-sm text-[#64748B]">
                Loading booking steps...
              </div>
            }
          >
            <SevenStepBookingFlow />
          </Suspense>
        </main>
        <PublicFooter />
      </div>
    </RoleGuard>
  );
}
