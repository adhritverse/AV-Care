"use client";

import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import AppointmentsConsole from "@/features/operations/AppointmentsConsole";

export default function SuperAdminAppointmentsPage() {
  return (
    <SuperAdminShell
      title="Platform Appointments"
      subtitle="Full oversight and status workflow control across all appointments."
    >
      <AppointmentsConsole />
    </SuperAdminShell>
  );
}
