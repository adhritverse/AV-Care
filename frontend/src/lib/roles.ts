import type { UserRole } from "@/types/api";

export const ROLE_DASHBOARD_ROUTES: Record<UserRole, string> = {
  SUPER_ADMIN: "/superadmin/dashboard",
  ADMIN: "/admin/dashboard",
  DOCTOR: "/doctor/dashboard",
  PATIENT: "/patient/dashboard",
};

export const ROLE_NAMESPACE_PREFIXES: Record<UserRole, string> = {
  SUPER_ADMIN: "/superadmin",
  ADMIN: "/admin",
  DOCTOR: "/doctor",
  PATIENT: "/patient",
};

export const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Administrator",
  ADMIN: "Hospital Administrator",
  DOCTOR: "Doctor",
  PATIENT: "Patient",
};

export function getDashboardPathForRole(role: UserRole): string {
  return ROLE_DASHBOARD_ROUTES[role] || "/patient/dashboard";
}

export function getRoleDisplayName(role: UserRole): string {
  return ROLE_DISPLAY_NAMES[role] || role;
}
