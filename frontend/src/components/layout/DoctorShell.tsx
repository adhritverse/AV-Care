"use client";

import React from "react";
import {
  Calendar,
  Clock,
  FileText,
  LayoutDashboard,
  User,
  Users,
} from "lucide-react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

export const DOCTOR_NAV: RoleNavItem[] = [
  { label: "Clinical Overview", href: "/doctor/dashboard", icon: LayoutDashboard, exact: true },
  { label: "My Appointments", href: "/doctor/appointments", icon: Calendar },
  { label: "My Schedule", href: "/doctor/schedule", icon: Clock },
  { label: "Assigned Patients", href: "/doctor/patients", icon: Users },
  { label: "Medical Records", href: "/doctor/medical-records", icon: FileText },
  { label: "My Profile", href: "/doctor/profile", icon: User },
];

export const DOCTOR_ROLES: ("DOCTOR")[] = ["DOCTOR"];

export default function DoctorShell({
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
      allowedRoles={DOCTOR_ROLES}
      portalLabel="Clinician Workspace"
      navItems={DOCTOR_NAV}
      title={title}
      subtitle={subtitle}
      actions={actions}
      isLayout={isLayout}
    >
      {children}
    </RolePortalShell>
  );
}
