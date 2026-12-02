"use client";

import React from "react";
import {
  BarChart3,
  Building2,
  Calendar,
  Clock,
  LayoutDashboard,
  Stethoscope,
  User,
  Users,
} from "lucide-react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

const ADMIN_NAV: RoleNavItem[] = [
  { label: "Operations Overview", href: "/admin/dashboard", icon: LayoutDashboard, exact: true },
  { label: "Appointments", href: "/admin/appointments", icon: Calendar },
  { label: "Patients", href: "/admin/patients", icon: Users },
  { label: "Doctors", href: "/admin/doctors", icon: Stethoscope },
  { label: "Departments", href: "/admin/departments", icon: Building2 },
  { label: "Schedules", href: "/admin/schedules", icon: Clock },
  { label: "Reports & Analytics", href: "/admin/reports", icon: BarChart3 },
  { label: "My Profile", href: "/admin/profile", icon: User },
];

export default function AdminShell({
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
    <RolePortalShell
      allowedRoles={["ADMIN"]}
      portalLabel="Hospital Operations"
      navItems={ADMIN_NAV}
      title={title}
      subtitle={subtitle}
      actions={actions}
    >
      {children}
    </RolePortalShell>
  );
}
