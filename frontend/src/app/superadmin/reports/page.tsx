"use client";

import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import ReportsConsole from "@/features/operations/ReportsConsole";

export default function SuperAdminReportsPage() {
  return (
    <SuperAdminShell
      title="Platform Analytics & Reports"
      subtitle="Filter clinical activity, department throughput, and export appointment data."
    >
      <ReportsConsole />
    </SuperAdminShell>
  );
}
