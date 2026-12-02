"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";

function extractClerkError(err: unknown): string {
  if (typeof err === "object" && err !== null && "errors" in err) {
    const errors = (err as { errors?: { longMessage?: string; message?: string }[] }).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      return errors[0].longMessage || errors[0].message || "Password reset failed.";
    }
  }
  if (err instanceof Error) return err.message;
  return "Unable to reset password. Please verify your code and try again.";
}

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailHint = searchParams.get("email") || "";
  const clerk = useClerk();

  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (code.trim().length < 4) {
      setError("Please enter the verification code sent to your email.");
      return;
    }
    if (password.length < 8) {
      setError("Your new password must be at least 8 characters long.");
      return;
    }
    if (password !== confirm) {
      setError("Both password fields must match.");
      return;
    }
    if (!clerk.loaded || !clerk.client) {
      setError("Authentication service is still initializing. Please wait.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await clerk.client.signIn.attemptFirstFactor({
        strategy: "reset_password_email_code",
        code: code.trim(),
        password,
      });

      if (result.status === "complete" && result.createdSessionId) {
        await clerk.setActive({ session: result.createdSessionId });
        setDone(true);
        router.replace("/dashboard");
      } else {
        setError(`Additional verification required (status: ${result.status}).`);
      }
    } catch (err) {
      setError(extractClerkError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-6">
        <Link
          href="/forgot-password"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#1B56DB]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Request New Code</span>
        </Link>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Verification & New Password</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0F1F2E]">Complete password reset</h1>
          <p className="text-sm text-[#64748B]">
            {emailHint
              ? `Enter the verification code sent to ${emailHint} and choose your new password.`
              : "Enter the verification code from your email and choose a strong new password."}
          </p>
        </div>

        {done ? (
          <div className="p-5 rounded-xl bg-[#F0FDF4] border border-emerald-200 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#15803D]">
              <CheckCircle2 className="w-5 h-5" />
              <span>Password Updated</span>
            </div>
            <p className="text-xs text-[#334155]">
              Your password has been updated and your session is active. Redirecting to your
              dashboard...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Email Verification Code
              </label>
              <input
                type="text"
                required
                inputMode="numeric"
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? "Updating Password..." : "Update Password & Sign In"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <PublicPageLayout>
      <Suspense
        fallback={
          <div className="max-w-md mx-auto px-4 py-14 text-sm text-[#64748B] text-center">
            Loading password reset form...
          </div>
        }
      >
        <ResetPasswordInner />
      </Suspense>
    </PublicPageLayout>
  );
}
