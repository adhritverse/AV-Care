"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, Loader2, LogOut, Menu, X } from "lucide-react";
import RoleGuard from "@/components/auth/RoleGuard";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import { getRoleDisplayName } from "@/lib/roles";
import type { UserRole } from "@/types/api";

export interface RoleNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const PortalShellLayoutContext = createContext<boolean>(false);

export function useIsInsidePortalLayout(): boolean {
  return useContext(PortalShellLayoutContext);
}

export function PortalPageFrame({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F1F2E] truncate">{title}</h1>
          {subtitle && <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </>
  );
}

export function RolePortalShell({
  allowedRoles,
  portalLabel,
  navItems,
  title = "",
  subtitle,
  actions,
  isLayout = false,
  children,
}: {
  allowedRoles: UserRole[];
  portalLabel: string;
  navItems: RoleNavItem[];
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  isLayout?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const insideLayout = useIsInsidePortalLayout();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const { profile, isLoggingOut, executeAuthenticated, logout } = useAuthSession();
  const queryClient = useQueryClient();
  const prefetchedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setPendingHref(null);
    setDrawerOpen(false);
    setNotifOpen(false);
    prefetchedRef.current.clear();
  }, [profile?.id]);

  useEffect(() => {
    setPendingHref(null);
    setDrawerOpen(false);
  }, [pathname]);

  // Warm sibling portal routes once per authenticated session so sidebar clicks transition promptly.
  useEffect(() => {
    if (!profile?.id || insideLayout) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    navItems.forEach((item, idx) => {
      if (item.href === pathname || prefetchedRef.current.has(item.href)) return;
      timers.push(
        setTimeout(() => {
          prefetchedRef.current.add(item.href);
          router.prefetch(item.href);
        }, 120 + idx * 45)
      );
    });
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [profile?.id, insideLayout, navItems, pathname, router]);

  const unreadQuery = useQuery({
    queryKey: ["notifications", "unread-count", profile?.id],
    enabled: Boolean(profile?.id) && !insideLayout && !isLoggingOut,
    staleTime: 60 * 1000,
    refetchInterval: (query) => {
      if (isLoggingOut) return false;
      if (typeof navigator !== "undefined" && !navigator.onLine) return false;
      const err = query.state.error;
      if (
        err instanceof ApiClientError &&
        (err.status === 401 || err.status === 403 || err.status === 500)
      ) {
        return false;
      }
      if (query.state.errorUpdateCount >= 2) return false;
      return 60 * 1000;
    },
    refetchIntervalInBackground: false,
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.getUnreadCount(token);
        return res.data;
      }),
  });

  const notificationsQuery = useQuery({
    queryKey: ["notifications", "list", profile?.id],
    enabled: Boolean(profile?.id && notifOpen && !insideLayout && !isLoggingOut),
    queryFn: async () =>
      executeAuthenticated(async (token) => {
        const res = await healthcareApi.listNotifications(token, { page: 1 });
        return res.data;
      }),
  });

  if (insideLayout && !isLayout) {
    return (
      <PortalPageFrame title={title} subtitle={subtitle} actions={actions}>
        {children}
      </PortalPageFrame>
    );
  }

  const handleMarkRead = async (id: string) => {
    await executeAuthenticated(async (token) => {
      await healthcareApi.markNotificationRead(token, id);
    });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleMarkAllRead = async () => {
    await executeAuthenticated(async (token) => {
      await healthcareApi.markAllNotificationsRead(token);
    });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const renderLinks = (closeDrawer?: () => void) => (
    <nav aria-label={`${portalLabel} Navigation`} className="flex-1 p-3 space-y-0.5 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const isPendingTarget = pendingHref === item.href && !active;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onMouseEnter={() => router.prefetch(item.href)}
            onClick={(e) => {
              if (pendingHref === item.href) {
                e.preventDefault();
                return;
              }
              if (!active) {
                setPendingHref(item.href);
              }
              closeDrawer?.();
            }}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              active
                ? "bg-[#EFF4FF] text-[#1B56DB] font-semibold"
                : isPendingTarget
                ? "bg-[#F1F5F9] text-[#0F1F2E] font-semibold"
                : "text-[#334155] hover:bg-[#F7F9FB] hover:text-[#0F1F2E]"
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {isPendingTarget && (
              <Loader2 className="w-3.5 h-3.5 text-[#1B56DB] animate-spin shrink-0" />
            )}
          </Link>
        );
      })}
    </nav>
  );

  const unreadCount = unreadQuery.data?.unread_count ?? 0;

  return (
    <PortalShellLayoutContext.Provider value={isLayout}>
      <RoleGuard allowedRoles={allowedRoles}>
        <div className="min-h-screen bg-[#F7F9FB] flex">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-[#E2E8F0] sticky top-0 h-screen shrink-0">
            <div className="h-14 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#0F1F2E] text-white flex items-center justify-center relative">
                  <span className="w-3 h-0.5 bg-white rounded-full absolute" />
                  <span className="w-0.5 h-3 bg-[#0D9488] rounded-full absolute" />
                </span>
                <div className="leading-none">
                  <span className="text-sm font-bold text-[#0F1F2E] block">AV Care</span>
                  <span className="text-[10px] font-semibold text-[#0D9488] uppercase tracking-wider">
                    {portalLabel}
                  </span>
                </div>
              </Link>
            </div>

            {renderLinks()}

            <div className="p-3 border-t border-[#E2E8F0] space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#F7F9FB] border border-[#E2E8F0]">
                <p className="font-semibold text-[#0F1F2E] truncate">{profile?.name}</p>
                <p className="text-[11px] text-[#64748B] truncate">{profile?.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-[#EFF4FF] text-[#1B56DB] text-[10px] font-semibold">
                  {profile ? getRoleDisplayName(profile.role) : portalLabel}
                </span>
              </div>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void logout()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:opacity-60 font-semibold cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
              </button>
            </div>
          </aside>

          {/* Mobile Drawer */}
          {drawerOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <div
                className="fixed inset-0 bg-[#0F1F2E]/40"
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative z-10 w-64 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E2E8F0]">
                <div className="h-14 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0F1F2E]">{portalLabel}</span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="p-1.5 rounded-lg text-[#64748B] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderLinks(() => setDrawerOpen(false))}
                <div className="p-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => void logout()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#B91C1C] disabled:opacity-60 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* Main Workspace */}
          <div className="flex-1 min-w-0 flex flex-col">
            <header className="sticky top-0 z-20 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#334155] cursor-pointer"
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0 flex items-center gap-2">
                  {title ? (
                    <>
                      <h1 className="text-base sm:text-lg font-bold text-[#0F1F2E] truncate">
                        {title}
                      </h1>
                      {subtitle && (
                        <span className="hidden md:inline text-xs text-[#64748B] truncate">
                          &bull; {subtitle}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                      {portalLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 relative">
                {actions}
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F7F9FB] text-[#334155] cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1B56DB] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed right-4 left-4 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-96 max-h-[75dvh] overflow-y-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-4 space-y-3 z-40">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F1F2E] uppercase tracking-wider">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="text-xs font-medium text-[#1B56DB] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>

                    {notificationsQuery.isLoading ? (
                      <p className="text-xs text-[#64748B] py-4 text-center">Loading alerts...</p>
                    ) : (notificationsQuery.data?.length ?? 0) === 0 ? (
                      <p className="text-xs text-[#64748B] py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <ul className="space-y-2 max-h-72 overflow-y-auto">
                        {notificationsQuery.data?.map((item) => (
                          <li
                            key={item.id}
                            className={`p-3 rounded-xl border text-xs space-y-1 ${
                              item.read
                                ? "bg-[#F7F9FB] border-[#E2E8F0]"
                                : "bg-[#EFF4FF]/60 border-[#1B56DB]/25"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-semibold text-[#0F1F2E]">{item.title}</p>
                              {!item.read && (
                                <button
                                  type="button"
                                  onClick={() => void handleMarkRead(item.id)}
                                  title="Mark read"
                                  className="text-[#1B56DB] hover:text-[#1646B5] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-[#334155] leading-relaxed">{item.message}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </header>

            <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full">{children}</main>
          </div>
        </div>
      </RoleGuard>
    </PortalShellLayoutContext.Provider>
  );
}
