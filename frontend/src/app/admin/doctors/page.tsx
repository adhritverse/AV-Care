"use client";

import React from "react";
import AdminShell from "@/components/layout/AdminShell";
import DoctorsConsole from "@/features/operations/DoctorsConsole";

export default function AdminDoctorsPage() {
  return (
    <AdminShell
      title="Doctors Roster"
      subtitle="Add and update physician profiles and active consultation availability."
    >
      <DoctorsConsole canArchive={false} />
    </AdminShell>
  );
}
