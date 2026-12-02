"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import ReportsConsole from "@/features/operations/ReportsConsole";

export default function AdminReportsPage() {
  return (
    <AdminShell
      title="Operations Reports & Analytics"
      subtitle="Review department utilization, physician volume, and appointment status trends."
    >
      <ReportsConsole />
    </AdminShell>
  );
}
