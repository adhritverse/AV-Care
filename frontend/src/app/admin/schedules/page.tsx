"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import SchedulesConsole from "@/features/operations/SchedulesConsole";

export default function AdminSchedulesPage() {
  return (
    <AdminShell
      title="Doctor Schedules & Shifts"
      subtitle="Configure doctor working days, consultation windows, and slot lengths."
    >
      <SchedulesConsole />
    </AdminShell>
  );
}
