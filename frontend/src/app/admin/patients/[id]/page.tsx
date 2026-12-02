"use client";

import React, { use } from "react";
import AdminShell from "@/components/layout/AdminShell";
import PatientDetailConsole from "@/features/operations/PatientDetailConsole";

export default function AdminPatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <AdminShell title="Patient Profile & Visits" subtitle={`Record ID: ${id}`}>
      <PatientDetailConsole patientId={id} backHref="/admin/patients" />
    </AdminShell>
  );
}
