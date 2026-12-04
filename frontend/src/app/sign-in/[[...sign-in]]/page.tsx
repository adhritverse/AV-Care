"use client";

import React from "react";
import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { ArrowRight, Lock } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";

export default function SignInCatchAllPage() {
  const { isSignedIn, profile } = useAuthSession();

  return (
    <PublicPageLayout>
      <div className="min-h-[calc(100vh-8rem)] bg-white bg-[radial-gradient(ellipse_at_top,_rgba(27,86,219,0.045),_transparent_55%)] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px] space-y-6">
          {/* Minimal Brand Header */}
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M12 8v8" />
                <path d="M8 12h8" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Welcome back
            </h1>
            <p className="text-xs text-slate-500">
              Sign in to your AV Care workspace
            </p>
          </div>

          {/* Auth Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgb(15,23,42,0.06)] p-6 sm:p-7 space-y-5">
            {isSignedIn && profile ? (
              <div className="text-center space-y-4 py-2">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-slate-900">Session active</h2>
                  <p className="text-xs text-slate-500">
                    Signed in as <span className="font-medium text-slate-900">{profile.name}</span>
                  </p>
                </div>
                <Link
                  href={getDashboardPathForRole(profile.role)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-medium hover:bg-[#1646B5] transition-colors"
                >
                  <span>Continue to Dashboard</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </Link>
              </div>
            ) : (
              <>
                <div className="flex justify-center">
                  <SignIn
                    routing="path"
                    path="/sign-in"
                    signUpUrl="/sign-up"
                    fallbackRedirectUrl="/dashboard"
                    appearance={{
                      variables: {
                        colorPrimary: "#1B56DB",
                        colorBackground: "#FFFFFF",
                        borderRadius: "0.5rem",
                      },
                      elements: {
                        rootBox: "w-full",
                        cardBox: "w-full shadow-none border-0 bg-transparent",
                        card: "w-full shadow-none border-0 p-0 bg-transparent",
                        headerTitle: "hidden",
                        headerSubtitle: "hidden",
                        footer: "hidden",
                      },
                    }}
                  />
                </div>

                <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-500">
                  <Link href="/forgot-password" className="hover:text-slate-900 transition-colors">
                    Forgot password?
                  </Link>
                  <Link href="/sign-up" className="text-[#1B56DB] font-medium hover:underline">
                    Create account
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Subtle Security Footer */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3 h-3" strokeWidth={1.75} />
            <span>Protected by AV Care role-isolated authentication</span>
          </div>
        </div>
      </div>
    </PublicPageLayout>
  );
}
