"use client";

import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import PatientsConsole from "@/features/operations/PatientsConsole";

export default function SuperAdminPatientsPage() {
  return (
    <SuperAdminShell
      title="Patient Directory"
      subtitle="Platform-wide view of registered patient profiles and medical history."
    >
      <PatientsConsole detailBasePath="/superadmin/patients" />
    </SuperAdminShell>
  );
}
