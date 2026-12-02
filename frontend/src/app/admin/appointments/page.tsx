"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import AppointmentsConsole from "@/features/operations/AppointmentsConsole";

export default function AdminAppointmentsPage() {
  return (
    <AdminShell
      title="Appointment Coordination"
      subtitle="Approve, reject, or manage patient visit requests across hospital departments."
    >
      <AppointmentsConsole />
    </AdminShell>
  );
}
