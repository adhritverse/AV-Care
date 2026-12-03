"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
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

const TOKEN_REFRESHABLE_CODES = new Set([
  "TOKEN_EXPIRED",
  "TOKEN_INVALID",
  "TOKEN_MISSING",
  "UNAUTHORIZED",
]);

export interface AuthSessionContextValue {
  isAuthLoaded: boolean;
  isSignedIn: boolean;
  isSyncing: boolean;
  isLoggingOut: boolean;
  profile: AuthUserProfile | null;
  syncError: SessionSyncError | null;
  getFreshToken: (options?: { forceRefresh?: boolean }) => Promise<string | null>;
  executeAuthenticated: <T>(fn: (token: string) => Promise<T>) => Promise<T>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoaded, isSignedIn, userId, sessionId, getToken } = useAuth();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isLoggingOutRef = useRef(false);
  const authEpochRef = useRef(0);
  const prevIdentityRef = useRef<string | null | undefined>(undefined);
  const syncInFlightRef = useRef<{ key: string; promise: Promise<AuthUserProfile> } | null>(null);

  const currentIdentity = isLoaded && isSignedIn && userId ? `${userId}:${sessionId ?? "default"}` : null;

  // Deterministic account/session-change isolation: cancel all in-flight queries and clear
  // all user-specific cached data immediately on sign-out, cross-tab switch, or account change.
  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn && isLoggingOutRef.current) {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
    }

    const prevIdentity = prevIdentityRef.current;
    prevIdentityRef.current = currentIdentity;

    if (prevIdentity !== undefined && prevIdentity !== currentIdentity) {
      authEpochRef.current += 1;
      syncInFlightRef.current = null;
      if (currentIdentity && isLoggingOutRef.current) {
        isLoggingOutRef.current = false;
        setIsLoggingOut(false);
      }
      void queryClient.cancelQueries();
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "public",
      });
    }
  }, [isLoaded, isSignedIn, currentIdentity, queryClient]);

  const getFreshToken = useCallback(
    async (options?: { forceRefresh?: boolean }) => {
      if (!isLoaded || !isSignedIn || !userId || isLoggingOutRef.current) return null;
      try {
        const token = await getToken(
          options?.forceRefresh ? { skipCache: true } : undefined
        );
        return token || null;
      } catch {
        throw new ApiClientError(
          "Unable to reach Clerk authentication service. Check your network connection and retry.",
          503,
          "AUTH_NETWORK_ERROR"
        );
      }
    },
    [isLoaded, isSignedIn, userId, getToken]
  );

  const executeAuthenticated = useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      const startEpoch = authEpochRef.current;
      const startUserId = userId;
      const token = await getFreshToken();
      if (!token) {
        throw new ApiClientError(
          "Session token could not be retrieved. Please sign in again.",
          401,
          "TOKEN_MISSING"
        );
      }

      try {
        const result = await fn(token);
        if (authEpochRef.current !== startEpoch || isLoggingOutRef.current) {
          throw new ApiClientError(
            "Authentication session changed while request was in flight.",
            401,
            "SESSION_CHANGED"
          );
        }
        return result;
      } catch (err) {
        if (authEpochRef.current !== startEpoch || isLoggingOutRef.current) {
          throw new ApiClientError(
            "Authentication session changed while request was in flight.",
            401,
            "SESSION_CHANGED"
          );
        }

        // Only perform at most ONE controlled token-refresh retry for genuine stale/expired JWTs.
        // Never retry 403 Forbidden or account-level rejections as token errors.
        if (
          err instanceof ApiClientError &&
          err.status === 401 &&
          TOKEN_REFRESHABLE_CODES.has(err.code || "UNAUTHORIZED") &&
          startUserId &&
          startUserId === userId
        ) {
          const freshToken = await getFreshToken({ forceRefresh: true });
          if (!freshToken) {
            throw new ApiClientError(
              "Your session has expired. Please sign in again.",
              401,
              "TOKEN_EXPIRED"
            );
          }
          const retryResult = await fn(freshToken);
          if (authEpochRef.current !== startEpoch || isLoggingOutRef.current) {
            throw new ApiClientError(
              "Authentication session changed while request was in flight.",
              401,
              "SESSION_CHANGED"
            );
          }
          return retryResult;
        }
        throw err;
      }
    },
    [getFreshToken, userId]
  );

  const syncQuery = useQuery<AuthUserProfile, ApiClientError | Error>({
    queryKey: ["auth", "session", userId, sessionId ?? "default"],
    enabled: Boolean(isLoaded && isSignedIn && userId && !isLoggingOut),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnMount: false,
    retry: (failureCount, err) => {
      if (err instanceof ApiClientError) {
        const isTransient =
          err.status === 408 ||
          err.status === 429 ||
          err.status === 502 ||
          err.status === 503 ||
          err.status === 504;
        if (!isTransient) return false;
      }
      return failureCount < 1;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 4000),
    queryFn: async () => {
      const flightKey = `${userId}:${sessionId ?? "default"}`;
      if (syncInFlightRef.current && syncInFlightRef.current.key === flightKey) {
        return syncInFlightRef.current.promise;
      }

      const startEpoch = authEpochRef.current;
      const promise = executeAuthenticated(async (token) => {
        const res = await healthcareApi.syncAuth(token);
        return res.data;
      }).finally(() => {
        if (syncInFlightRef.current?.promise === promise) {
          syncInFlightRef.current = null;
        }
      });

      syncInFlightRef.current = { key: flightKey, promise };
      const synced = await promise;
      if (authEpochRef.current !== startEpoch || isLoggingOutRef.current) {
        throw new ApiClientError("Session changed during synchronization.", 401, "SESSION_CHANGED");
      }
      return synced;
    },
  });

  const syncError: SessionSyncError | null = useMemo(() => {
    if (!syncQuery.error) return null;
    if (syncQuery.error instanceof ApiClientError) {
      if (syncQuery.error.code === "SESSION_CHANGED") return null;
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

  const { refetch: refetchSession } = syncQuery;
  const refreshProfile = useCallback(async () => {
    if (!isLoaded || !isSignedIn || !userId || isLoggingOutRef.current) return;
    syncInFlightRef.current = null;
    await refetchSession();
  }, [isLoaded, isSignedIn, userId, refetchSession]);

  const logout = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    authEpochRef.current += 1;
    syncInFlightRef.current = null;

    try {
      await queryClient.cancelQueries();
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "public",
      });
      await signOut({ redirectUrl: "/" });
      router.refresh();
    } catch {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  }, [queryClient, signOut, router]);

  // Identity-verified profile: guarantees a previous user's profile/role can never be
  // exposed during account switching or sign-out transitions.
  const verifiedProfile = useMemo(() => {
    if (!isLoaded || !isSignedIn || !userId || isLoggingOut) return null;
    const candidate = syncQuery.data;
    if (!candidate || candidate.clerk_user_id !== userId) return null;
    return candidate;
  }, [isLoaded, isSignedIn, userId, isLoggingOut, syncQuery.data]);

  const effectiveSignedIn = Boolean(isLoaded && isSignedIn && userId && !isLoggingOut);

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      isAuthLoaded: isLoaded,
      isSignedIn: effectiveSignedIn,
      isSyncing: Boolean(
        effectiveSignedIn &&
          (syncQuery.isLoading || syncQuery.isFetching) &&
          !verifiedProfile
      ),
      isLoggingOut,
      profile: verifiedProfile,
      syncError: effectiveSignedIn ? syncError : null,
      getFreshToken,
      executeAuthenticated,
      refreshProfile,
      logout,
    }),
    [
      isLoaded,
      effectiveSignedIn,
      syncQuery.isLoading,
      syncQuery.isFetching,
      isLoggingOut,
      verifiedProfile,
      syncError,
      getFreshToken,
      executeAuthenticated,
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

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error("useAuthSession must be used inside AuthSessionProvider");
  }
  return ctx;
}
