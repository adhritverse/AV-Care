"use client";

import React, { use } from "react";
import DoctorShell from "@/components/layout/DoctorShell";
import PatientDetailConsole from "@/features/operations/PatientDetailConsole";

export default function DoctorPatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <DoctorShell title="Patient Clinical Chart" subtitle={`Patient ID: ${id}`}>
      <PatientDetailConsole patientId={id} backHref="/doctor/patients" />
    </DoctorShell>
  );
}
