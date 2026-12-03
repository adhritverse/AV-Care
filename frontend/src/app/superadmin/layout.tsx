import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return <SuperAdminShell isLayout>{children}</SuperAdminShell>;
}
