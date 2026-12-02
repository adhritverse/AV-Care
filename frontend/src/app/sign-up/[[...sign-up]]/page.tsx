"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignUp } from "@clerk/nextjs";
import { ShieldCheck, UserPlus } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";

function SignUpInner() {
  const searchParams = useSearchParams();
  const hasInviteTicket = Boolean(searchParams.get("__clerk_ticket"));
  const { isSignedIn, profile } = useAuthSession();

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
          {hasInviteTicket ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
          <span>{hasInviteTicket ? "Staff & Clinician Onboarding" : "Patient Registration"}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E]">
          {hasInviteTicket
            ? "Complete your AV Care account setup"
            : "Create your AV Care patient account"}
        </h1>
        <p className="text-sm text-[#64748B]">
          {hasInviteTicket
            ? "Verify your details and choose a strong personal password via Clerk. Once complete, you will be routed to your assigned workspace."
            : "Self-registered accounts are provisioned with patient portal access to schedule visits and view medical records."}
        </p>
      </div>

      {isSignedIn && profile ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-[#334155]">
            You are already signed in as <strong className="text-[#0F1F2E]">{profile.name}</strong>.
          </p>
          <Link
            href={getDashboardPathForRole(profile.role)}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold hover:bg-[#1646B5]"
          >
            Open Your Dashboard
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center space-y-4">
          <SignUp
            routing="path"
            path="/sign-up"
            signInUrl="/sign-in"
            fallbackRedirectUrl="/dashboard"
            appearance={{
              variables: {
                colorPrimary: "#1B56DB",
                colorBackground: "#FFFFFF",
                borderRadius: "0.75rem",
              },
            }}
          />
          {!hasInviteTicket && (
            <p className="text-xs text-[#64748B]">
              Clinical staff and administrators sign in using their invited email.{" "}
              <Link href="/sign-in" className="text-[#1B56DB] font-medium hover:underline">
                Sign in instead
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function SignUpCatchAllPage() {
  return (
    <PublicPageLayout>
      <Suspense
        fallback={
          <div className="max-w-lg mx-auto px-4 py-12 text-center text-sm text-[#64748B]">
            Loading onboarding form...
          </div>
        }
      >
        <SignUpInner />
      </Suspense>
    </PublicPageLayout>
  );
}
