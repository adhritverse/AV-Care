"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, LogOut, RefreshCw } from "lucide-react";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole } from "@/lib/roles";

export default function DashboardRedirectPage() {
  const router = useRouter();
  const {
    isAuthLoaded,
    isSignedIn,
    isSyncing,
    isLoggingOut,
    profile,
    syncError,
    refreshProfile,
    logout,
  } = useAuthSession();

  useEffect(() => {
    if (!isAuthLoaded || isLoggingOut) return;
    if (!isSignedIn) {
      router.replace("/sign-in");
      return;
    }
    if (profile) {
      router.replace(getDashboardPathForRole(profile.role));
    }
  }, [isAuthLoaded, isSignedIn, isLoggingOut, profile, router]);

  if (isLoggingOut) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#1B56DB] border-t-transparent animate-spin" />
        <p className="text-sm text-[#64748B]">Signing out securely...</p>
      </div>
    );
  }

  if (syncError) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 space-y-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold text-[#0F1F2E]">Unable to Open Workspace</h1>
          <p className="text-sm text-[#64748B]">{syncError.message}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] text-[#334155] text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center px-4 py-2 rounded-lg border border-[#E2E8F0] text-[#334155] text-sm font-semibold"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FB] flex flex-col items-center justify-center p-6 gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#1B56DB] border-t-transparent animate-spin" />
      <p className="text-sm text-[#64748B]">
        {isSyncing ? "Syncing account and role with AV Care..." : "Opening your authorized workspace..."}
      </p>
    </div>
  );
}
