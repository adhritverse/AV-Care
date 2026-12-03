"use client";

import React from "react";
import {
  BarChart3,
  Building2,
  Calendar,
  FileSearch,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
  UserCog,
} from "lucide-react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

export const SUPER_ADMIN_NAV: RoleNavItem[] = [
  { label: "Platform Overview", href: "/superadmin/dashboard", icon: LayoutDashboard, exact: true },
  { label: "User Management", href: "/superadmin/users", icon: UserCog },
  { label: "Administrators", href: "/superadmin/admins", icon: ShieldCheck },
  { label: "Doctors", href: "/superadmin/doctors", icon: Stethoscope },
  { label: "Patients", href: "/superadmin/patients", icon: Users },
  { label: "Departments", href: "/superadmin/departments", icon: Building2 },
  { label: "Appointments", href: "/superadmin/appointments", icon: Calendar },
  { label: "Reports & Analytics", href: "/superadmin/reports", icon: BarChart3 },
  { label: "Audit Logs", href: "/superadmin/audit-logs", icon: FileSearch },
  { label: "System & Org Settings", href: "/superadmin/settings", icon: Settings },
];

export const SUPER_ADMIN_ROLES: ("SUPER_ADMIN")[] = ["SUPER_ADMIN"];

export default function SuperAdminShell({
  title,
  subtitle,
  actions,
  isLayout = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  isLayout?: boolean;
  children: React.ReactNode;
}) {
  return (
    <RolePortalShell
      allowedRoles={SUPER_ADMIN_ROLES}
      portalLabel="Super Admin Governance"
      navItems={SUPER_ADMIN_NAV}
      title={title}
      subtitle={subtitle}
      actions={actions}
      isLayout={isLayout}
    >
      {children}
    </RolePortalShell>
  );
}
