"use client";

import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import type { AuthUserProfile } from "@/types/api";

export interface SessionSyncError {
  message: string;
  status?: number;
  code?: string;
}

interface AuthSessionContextValue {
  isAuthLoaded: boolean;
  isSignedIn: boolean;
  isSyncing: boolean;
  profile: AuthUserProfile | null;
  syncError: SessionSyncError | null;
  getFreshToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();

  const getFreshToken = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return null;
    return await getToken();
  }, [isLoaded, isSignedIn, getToken]);

  const syncQuery = useQuery<AuthUserProfile, ApiClientError | Error>({
    queryKey: ["auth", "session", userId],
    enabled: Boolean(isLoaded && isSignedIn && userId),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnMount: false,
    retry: (failureCount, err) => {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        return false;
      }
      return failureCount < 2;
    },
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error("Session token could not be retrieved. Please sign in again.");
      }
      const res = await healthcareApi.syncAuth(token);
      return res.data;
    },
  });

  const syncError: SessionSyncError | null = useMemo(() => {
    if (!syncQuery.error) return null;
    if (syncQuery.error instanceof ApiClientError) {
      return {
        message: syncQuery.error.message,
        status: syncQuery.error.status,
        code: syncQuery.error.code,
      };
    }
    return {
      message: syncQuery.error.message || "Unable to verify session with AV Care server.",
    };
  }, [syncQuery.error]);

  const refreshProfile = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["auth", "session"] });
    await syncQuery.refetch();
  }, [queryClient, syncQuery]);

  const logout = useCallback(async () => {
    queryClient.clear();
    await signOut({ redirectUrl: "/" });
  }, [queryClient, signOut]);

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      isAuthLoaded: isLoaded,
      isSignedIn: Boolean(isLoaded && isSignedIn),
      isSyncing: Boolean(isLoaded && isSignedIn && (syncQuery.isLoading || syncQuery.isFetching) && !syncQuery.data),
      profile: isSignedIn ? syncQuery.data ?? null : null,
      syncError: isSignedIn ? syncError : null,
      getFreshToken,
      refreshProfile,
      logout,
    }),
    [
      isLoaded,
      isSignedIn,
      syncQuery.isLoading,
      syncQuery.isFetching,
      syncQuery.data,
      syncError,
      getFreshToken,
      refreshProfile,
      logout,
    ]
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession() {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error("useAuthSession must be used inside AuthSessionProvider");
  }
  return ctx;
}
