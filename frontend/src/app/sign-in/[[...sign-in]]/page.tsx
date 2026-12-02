"use client";

import React from "react";
import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { Lock } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";

export default function SignInCatchAllPage() {
  const { isSignedIn, profile } = useAuthSession();

  return (
    <PublicPageLayout>
      <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
            <Lock className="w-3.5 h-3.5" />
            <span>AV Care Secure Access</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1F2E]">
            Sign in to your account
          </h1>
          <p className="text-sm text-[#64748B]">
            Your role and workspace are verified directly with the AV Care platform after sign-in.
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
            <SignIn
              routing="path"
              path="/sign-in"
              signUpUrl="/sign-up"
              fallbackRedirectUrl="/dashboard"
              appearance={{
                variables: {
                  colorPrimary: "#1B56DB",
                  colorBackground: "#FFFFFF",
                  borderRadius: "0.75rem",
                },
              }}
            />
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#64748B]">
              <Link href="/forgot-password" className="text-[#1B56DB] font-medium hover:underline">
                Forgot password? Reset via email code
              </Link>
              <span>&bull;</span>
              <Link href="/sign-up" className="text-[#1B56DB] font-medium hover:underline">
                New patient? Create an account
              </Link>
            </div>
          </div>
        )}
      </div>
    </PublicPageLayout>
  );
}
