"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, LogOut, Menu, X } from "lucide-react";
import RoleGuard from "@/components/auth/RoleGuard";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { healthcareApi } from "@/services/healthcareApi";
import { getRoleDisplayName } from "@/lib/roles";
import type { UserRole } from "@/types/api";

export interface RoleNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

export function RolePortalShell({
  allowedRoles,
  portalLabel,
  navItems,
  title,
  subtitle,
  actions,
  children,
}: {
  allowedRoles: UserRole[];
  portalLabel: string;
  navItems: RoleNavItem[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { profile, getFreshToken, logout } = useAuthSession();
  const queryClient = useQueryClient();

  const unreadQuery = useQuery({
    queryKey: ["notifications", "unread-count", profile?.id],
    enabled: Boolean(profile?.id),
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) return { unread_count: 0 };
      const res = await healthcareApi.getUnreadCount(token);
      return res.data;
    },
  });

  const notificationsQuery = useQuery({
    queryKey: ["notifications", "list", profile?.id],
    enabled: Boolean(profile?.id && notifOpen),
    queryFn: async () => {
      const token = await getFreshToken();
      if (!token) return [];
      const res = await healthcareApi.listNotifications(token, { page: 1 });
      return res.data;
    },
  });

  const handleMarkRead = async (id: string) => {
    const token = await getFreshToken();
    if (!token) return;
    await healthcareApi.markNotificationRead(token, id);
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleMarkAllRead = async () => {
    const token = await getFreshToken();
    if (!token) return;
    await healthcareApi.markAllNotificationsRead(token);
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav aria-label={`${portalLabel} Navigation`} className="flex-1 p-3 space-y-0.5 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              active
                ? "bg-[#EFF4FF] text-[#1B56DB] font-semibold"
                : "text-[#334155] hover:bg-[#F7F9FB] hover:text-[#0F1F2E]"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const unreadCount = unreadQuery.data?.unread_count ?? 0;

  return (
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
              onClick={() => void logout()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#FEF2F2] hover:text-[#B91C1C] font-semibold cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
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
                  onClick={() => void logout()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#B91C1C] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#334155] cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-[#0F1F2E] truncate">{title}</h1>
                {subtitle && <p className="text-xs sm:text-sm text-[#64748B] truncate">{subtitle}</p>}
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
                <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-4 space-y-3 z-40">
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
  );
}
