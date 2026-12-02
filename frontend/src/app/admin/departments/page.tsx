"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import DepartmentsConsole from "@/features/operations/DepartmentsConsole";

export default function AdminDepartmentsPage() {
  return (
    <AdminShell
      title="Hospital Departments"
      subtitle="Create and manage hospital departments."
    >
      <DepartmentsConsole canArchive={false} />
    </AdminShell>
  );
}
