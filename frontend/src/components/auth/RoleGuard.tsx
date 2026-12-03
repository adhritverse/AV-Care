"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Lock, LogOut, RefreshCw } from "lucide-react";
import PortalRouteSkeleton from "@/components/layout/PortalRouteSkeleton";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { getDashboardPathForRole, getRoleDisplayName } from "@/lib/roles";
import type { UserRole } from "@/types/api";

export default function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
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

  const allowedKey = allowedRoles.join(",");
  useEffect(() => {
    if (!isAuthLoaded || isLoggingOut) return;
    if (!isSignedIn) {
      router.replace("/sign-in");
      return;
    }
    if (profile && !allowedKey.split(",").includes(profile.role)) {
      router.replace(getDashboardPathForRole(profile.role));
    }
  }, [isAuthLoaded, isSignedIn, isLoggingOut, profile, allowedKey, router]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        router.refresh();
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [router]);

  if (isLoggingOut) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-7 h-7 rounded-full border-2 border-[#1B56DB] border-t-transparent animate-spin" />
        <p className="text-sm font-medium text-[#64748B]">Signing out securely...</p>
      </div>
    );
  }

  if (!isAuthLoaded || isSyncing || (isSignedIn && !profile && !syncError)) {
    return (
      <div className="min-h-screen bg-[#F7F9FB]">
        <div className="px-6 pt-5 flex items-center gap-2 text-xs font-medium text-[#64748B]">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-[#1B56DB] border-t-transparent animate-spin" />
          <span>Synchronizing your AV Care workspace...</span>
        </div>
        <PortalRouteSkeleton />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#EFF4FF] text-[#1B56DB] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold text-[#0F1F2E]">Authentication Required</h1>
          <p className="text-sm text-[#64748B]">
            Please sign in with your authorized AV Care account to access this workspace.
          </p>
          <Link
            href="/sign-in"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold hover:bg-[#1646B5]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (syncError || !profile) {
    const isRestricted =
      syncError?.status === 403 ||
      syncError?.code === "ACCOUNT_INACTIVE" ||
      syncError?.code === "INVITATION_EXPIRED" ||
      syncError?.code === "INVITATION_REVOKED" ||
      syncError?.code === "EMAIL_VERIFICATION_REQUIRED" ||
      syncError?.code === "EMAIL_ACCOUNT_CONFLICT";
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[#0F1F2E]">
              {isRestricted ? "Account Access Restricted" : "Unable to Load User Profile"}
            </h1>
            <p className="text-sm text-[#64748B]">
              {syncError?.message ||
                "Your profile could not be verified with the AV Care backend service."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {!isRestricted && (
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold cursor-pointer hover:bg-[#1646B5]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Verification</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white text-[#334155] text-sm font-semibold cursor-pointer hover:bg-[#F7F9FB]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.status !== "ACTIVE") {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 space-y-4">
          <h1 className="text-lg font-bold text-[#0F1F2E]">Account {profile.status}</h1>
          <p className="text-sm text-[#64748B]">
            Your AV Care account is currently marked as {profile.status}. Please contact your system
            administrator for assistance.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F1F2E] text-white text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    const authorizedPath = getDashboardPathForRole(profile.role);
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4 text-center">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[#0F1F2E]">Access Restricted</h1>
            <p className="text-sm text-[#64748B]">
              You are signed in as{" "}
              <strong className="text-[#0F1F2E]">{getRoleDisplayName(profile.role)}</strong>. This
              workspace requires a different role. Redirecting to your authorized dashboard...
            </p>
          </div>
          <Link
            href={authorizedPath}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1B56DB] text-white text-sm font-semibold hover:bg-[#1646B5]"
          >
            Open My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <React.Fragment key={profile.clerk_user_id}>{children}</React.Fragment>;
}
