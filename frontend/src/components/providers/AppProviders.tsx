"use client";

import React, { useState } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { ApiClientError } from "@/services/apiClient";
import { getAuthConfigStatus } from "@/lib/authConfig";
import { AuthSessionProvider } from "@/components/providers/AuthSessionProvider";

function MissingAuthConfigScreen({ missingKeys }: { missingKeys: string[] }) {
  return (
    <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <div className="w-11 h-11 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-[#0F1F2E]">
          Authentication Configuration Required
        </h1>
        <p className="text-sm text-[#334155] leading-relaxed">
          AV Care requires valid Clerk authentication environment variables before user sign-in or
          portal sessions can run. No demonstration fallback is active.
        </p>
        <div className="bg-[#F7F9FB] border border-[#E2E8F0] rounded-xl p-4 space-y-2 text-xs">
          <p className="font-semibold text-[#0F1F2E]">Missing or invalid keys in frontend/.env.local:</p>
          <ul className="list-disc pl-5 space-y-1 font-mono text-[#B91C1C]">
            {missingKeys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-[#64748B]">
          Configure a valid <code className="font-mono">pk_test_...</code> or{" "}
          <code className="font-mono">pk_live_...</code> publishable key and restart the Next.js
          server.
        </p>
      </div>
    </div>
  );
}

export default function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            gcTime: 15 * 60 * 1000,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: (failureCount, err) => {
              if (err instanceof ApiClientError) {
                // Never retry client errors (4xx except 408/429) or application-level 500 errors.
                const isRetryableStatus =
                  err.status === 408 ||
                  err.status === 429 ||
                  err.status === 502 ||
                  err.status === 503 ||
                  err.status === 504;
                if (!isRetryableStatus) return false;
              }
              return failureCount < 1;
            },
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 4000),
          },
        },
      })
  );

  const authConfig = getAuthConfigStatus();

  if (!authConfig.isConfigured) {
    return <MissingAuthConfigScreen missingKeys={authConfig.missingKeys} />;
  }

  return (
    <ClerkProvider
      publishableKey={authConfig.publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      afterSignOutUrl="/"
    >
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>{children}</AuthSessionProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}
