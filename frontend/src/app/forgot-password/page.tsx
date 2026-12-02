"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { ArrowLeft, Mail } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";

function extractClerkError(err: unknown): string {
  if (typeof err === "object" && err !== null && "errors" in err) {
    const errors = (err as { errors?: { longMessage?: string; message?: string }[] }).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      return errors[0].longMessage || errors[0].message || "Unable to start password reset.";
    }
  }
  if (err instanceof Error) return err.message;
  return "Unable to send password reset code.";
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const clerk = useClerk();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!clerk.loaded || !clerk.client) {
      setError("Authentication service is still initializing. Please try again in a moment.");
      return;
    }

    setSubmitting(true);
    try {
      await clerk.client.signIn.create({
        strategy: "reset_password_email_code",
        identifier: email.trim(),
      });
      router.push(`/reset-password?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setError(extractClerkError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicPageLayout>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-6">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#1B56DB]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#0F1F2E]">Reset your password</h1>
            <p className="text-sm text-[#64748B]">
              Enter the email address associated with your AV Care account to receive a verification
              code.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? "Sending Verification Code..." : "Send Verification Code"}
            </button>
          </form>
        </div>
      </div>
    </PublicPageLayout>
  );
}
