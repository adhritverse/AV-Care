"use client";

import React, { use } from "react";
import SuperAdminShell from "@/components/layout/SuperAdminShell";
import PatientDetailConsole from "@/features/operations/PatientDetailConsole";

export default function SuperAdminPatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <SuperAdminShell title="Patient Profile & History" subtitle={`Record ID: ${id}`}>
      <PatientDetailConsole patientId={id} backHref="/superadmin/patients" />
    </SuperAdminShell>
  );
}
