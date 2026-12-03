"use client";

import React, { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/StateFeedback";
import { useAuthSession } from "@/components/providers/AuthSessionProvider";
import { ApiClientError } from "@/services/apiClient";
import { healthcareApi } from "@/services/healthcareApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { PatientProfile } from "@/types/api";

export default function PatientsConsole({ detailBasePath }: { detailBasePath: string }) {
  const { profile, getFreshToken, executeAuthenticated } = useAuthSession();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    date_of_birth: "",
    gender: "",
    blood_group: "",
    address: "",
    emergency_contact: "",
  });

  const query = useQuery({
    queryKey: ["admin", "patients", profile?.id, debouncedSearch, page],
    enabled: Boolean(profile?.id),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      executeAuthenticated(async (token) =>
        healthcareApi.listPatients(token, {
          search: debouncedSearch.trim() || undefined,
          page,
          page_size: 20,
        })
      ),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error("Session expired.");
      await healthcareApi.createPatient(token, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || undefined,
        blood_group: form.blood_group || undefined,
        address: form.address.trim() || undefined,
        emergency_contact: form.emergency_contact.trim() || undefined,
      });
      setShowCreate(false);
      setForm({
        name: "",
        email: "",
        phone: "",
        date_of_birth: "",
        gender: "",
        blood_group: "",
        address: "",
        emergency_contact: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "patients"] });
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Could not create patient record.");
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnDef<PatientProfile>[] = [
    {
      key: "name",
      header: "Patient",
      render: (p) => (
        <div>
          <p className="font-semibold text-[#0F1F2E]">{p.name || "Unnamed Patient"}</p>
          <p className="text-xs text-[#64748B]">{p.email || "No email recorded"}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (p) => <span className="text-xs text-[#334155]">{p.phone || "—"}</span>,
    },
    {
      key: "demographics",
      header: "Blood / Gender",
      render: (p) => (
        <span className="text-xs text-[#334155]">
          {[p.blood_group, p.gender].filter(Boolean).join(" / ") || "Not specified"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Account Status",
      render: (p) => (
        <span className="px-2 py-0.5 rounded-full bg-[#F7F9FB] border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]">
          {p.account_status || "ACTIVE"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Profile",
      render: (p) => (
        <Link
          href={`${detailBasePath}/${p.id}`}
          className="text-xs font-semibold text-[#1B56DB] hover:underline"
        >
          Open Record &rarr;
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            placeholder="Search patients by name, email, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm focus:outline-none focus:border-[#1B56DB]"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B56DB] hover:bg-[#1646B5] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Register Patient</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F1F2E]">Register New Patient Record</h2>
          {formError && (
            <p className="p-3 rounded-lg bg-[#FEF2F2] border border-red-200 text-xs text-[#B91C1C]">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              required
              placeholder="Full Name *"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email Address *"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm((f) => ({ ...f, date_of_birth: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
            <select
              value={form.gender}
              onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            >
              <option value="">Gender (optional)</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
            <input
              placeholder="Blood Group (e.g., O+)"
              value={form.blood_group}
              onChange={(e) => setForm((f) => ({ ...f, blood_group: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#1B56DB] text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? "Saving..." : "Create Patient"}
            </button>
          </div>
        </form>
      )}

      {query.isError ? (
        <ErrorState
          message={
            query.error instanceof ApiClientError ? query.error.message : "Failed to load patients."
          }
          statusCode={query.error instanceof ApiClientError ? query.error.status : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataTable
          rows={query.data?.data ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={query.isLoading}
          meta={query.data?.meta}
          onPageChange={setPage}
          emptyTitle="No patients registered"
          emptyDescription="Registered patients will appear here as soon as accounts are created."
        />
      )}
    </div>
  );
}
