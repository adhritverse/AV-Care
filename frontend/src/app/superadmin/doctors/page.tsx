"use client";

import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import DoctorsConsole from "@/features/operations/DoctorsConsole";

export default function SuperAdminDoctorsPage() {
  return (
    <SuperAdminShell
      title="Doctor Directory & Provisioning"
      subtitle="Manage medical staff profiles, status, and archival governance."
    >
      <DoctorsConsole canArchive />
    </SuperAdminShell>
  );
}
