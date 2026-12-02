"use client";

import React from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import DepartmentsConsole from "@/features/operations/DepartmentsConsole";

export default function SuperAdminDepartmentsPage() {
  return (
    <SuperAdminShell
      title="Clinical Departments"
      subtitle="Create, edit, and retire clinical departments."
    >
      <DepartmentsConsole canArchive />
    </SuperAdminShell>
  );
}
