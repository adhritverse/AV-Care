"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import PatientsConsole from "@/features/operations/PatientsConsole";

export default function AdminPatientsPage() {
  return (
    <AdminShell
      title="Hospital Patients"
      subtitle="Register and manage patient demographic records."
    >
      <PatientsConsole detailBasePath="/admin/patients" />
    </AdminShell>
  );
}
