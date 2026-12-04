import { apiRequest } from "@/services/apiClient";
import type {
  Appointment,
  AppointmentHistoryEntry,
  AppointmentStatus,
  AuditLogEntry,
  AuthUserProfile,
  Department,
  Doctor,
  DoctorAvailabilityResponse,
  DoctorSchedule,
  MedicalRecord,
  NotificationItem,
  PatientProfile,
} from "@/types/api";

export const healthcareApi = {
  // Public
  health: () => apiRequest<{ status: string; database: string }>("/health"),

  listDepartments: (params?: { search?: string; status?: string; page?: number; page_size?: number }) =>
    apiRequest<Department[]>("/departments", { params }),

  getDepartment: (idOrSlug: string) => apiRequest<Department>(`/departments/${idOrSlug}`),

  getDepartmentDoctors: (idOrSlug: string, params?: { page?: number; page_size?: number }) =>
    apiRequest<Doctor[]>(`/departments/${idOrSlug}/doctors`, { params }),

  listDoctors: (
    params?: {
      department_id?: string;
      department?: string;
      specialization?: string;
      search?: string;
      status?: string;
      page?: number;
      page_size?: number;
    },
    token?: string | null
  ) => apiRequest<Doctor[]>("/doctors", { params, token }),

  getDoctor: (idOrSlug: string) => apiRequest<Doctor>(`/doctors/${idOrSlug}`),

  getDoctorAvailability: (idOrSlug: string, date: string) =>
    apiRequest<DoctorAvailabilityResponse>(`/doctors/${idOrSlug}/availability`, {
      params: { date },
    }),

  submitContact: (payload: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }) => apiRequest<{ id: string; status: string }>("/contact", { method: "POST", body: payload }),

  // Auth & Profile
  syncAuth: (token: string) =>
    apiRequest<AuthUserProfile>("/auth/sync", { method: "POST", token }),

  getAuthMe: (token: string) => apiRequest<AuthUserProfile>("/auth/me", { token }),

  updateAuthMe: (token: string, body: { name?: string; phone?: string }) =>
    apiRequest<AuthUserProfile>("/auth/me", { method: "PATCH", token, body }),

  // Appointments
  bookAppointment: (
    token: string,
    body: {
      department_id: string;
      doctor_id: string;
      patient_id?: string;
      date: string;
      start_time: string;
      reason: string;
      notes?: string;
      package_name?: string;
    },
    options?: { idempotencyKey?: string }
  ) =>
    apiRequest<Appointment>("/appointments", {
      method: "POST",
      token,
      body,
      ...(options?.idempotencyKey
        ? { headers: { "X-Idempotency-Key": options.idempotencyKey } }
        : {}),
    }),

  lookupAppointmentByIdempotencyKey: (token: string, idempotencyKey: string) =>
    apiRequest<{ found: boolean; appointment: Appointment | null }>("/appointments/lookup", {
      token,
      params: { idempotency_key: idempotencyKey },
    }),

  listAllAppointments: (
    token: string,
    params?: {
      status?: string;
      date?: string;
      search?: string;
      doctor_id?: string;
      department_id?: string;
      page?: number;
      page_size?: number;
    }
  ) => apiRequest<Appointment[]>("/appointments", { token, params }),

  listMyAppointments: (token: string, params?: { status?: string; page?: number; page_size?: number }) =>
    apiRequest<Appointment[]>("/appointments/me", { token, params }),

  listDoctorMyAppointments: (
    token: string,
    params?: { status?: string; date?: string; search?: string; page?: number; page_size?: number }
  ) => apiRequest<Appointment[]>("/appointments/doctor/me", { token, params }),

  getAppointment: (token: string, id: string) =>
    apiRequest<Appointment>(`/appointments/${id}`, { token }),

  getAppointmentHistory: (token: string, id: string) =>
    apiRequest<{
      appointment_id: string;
      appointment_reference: string;
      status: AppointmentStatus;
      history: AppointmentHistoryEntry[];
    }>(`/appointments/${id}/history`, { token }),

  approveAppointment: (token: string, id: string, reason?: string) =>
    apiRequest<Appointment>(`/appointments/${id}/approve`, {
      method: "POST",
      token,
      body: { reason: reason || "" },
    }),

  rejectAppointment: (token: string, id: string, reason: string) =>
    apiRequest<Appointment>(`/appointments/${id}/reject`, {
      method: "POST",
      token,
      body: { reason },
    }),

  cancelAppointment: (token: string, id: string, reason?: string) =>
    apiRequest<Appointment>(`/appointments/${id}/cancel`, {
      method: "POST",
      token,
      body: { reason: reason || "" },
    }),

  rescheduleAppointment: (
    token: string,
    id: string,
    body: { date: string; start_time: string; reason?: string }
  ) => apiRequest<Appointment>(`/appointments/${id}/reschedule`, { method: "POST", token, body }),

  completeAppointment: (
    token: string,
    id: string,
    body: { status: "COMPLETED" | "NO_SHOW"; consultation_notes?: string; diagnosis?: string }
  ) => apiRequest<Appointment>(`/appointments/${id}/complete`, { method: "POST", token, body }),

  // Patients
  listPatients: (token: string, params?: { search?: string; page?: number; page_size?: number }) =>
    apiRequest<PatientProfile[]>("/patients", { token, params }),

  createPatient: (
    token: string,
    body: {
      name: string;
      email: string;
      phone?: string;
      date_of_birth?: string | null;
      gender?: string;
      blood_group?: string;
      address?: string;
      emergency_contact?: string;
    }
  ) => apiRequest<PatientProfile>("/patients", { method: "POST", token, body }),

  getPatient: (token: string, patientId: string) =>
    apiRequest<PatientProfile>(`/patients/${patientId}`, { token }),

  getPatientAppointments: (
    token: string,
    patientId: string,
    params?: { status?: string; page?: number; page_size?: number }
  ) => apiRequest<Appointment[]>(`/patients/${patientId}/appointments`, { token, params }),

  getMyPatientProfile: (token: string) => apiRequest<PatientProfile>("/patients/me", { token }),

  updateMyPatientProfile: (token: string, body: Partial<PatientProfile>) =>
    apiRequest<PatientProfile>("/patients/me", { method: "PATCH", token, body }),

  // Doctors & Departments Admin Management
  createDepartment: (
    token: string,
    body: { name: string; description: string; long_description?: string; equipment?: string }
  ) => apiRequest<Department>("/departments", { method: "POST", token, body }),

  updateDepartment: (token: string, id: string, body: Partial<Department>) =>
    apiRequest<Department>(`/departments/${id}`, { method: "PATCH", token, body }),

  archiveDepartment: (token: string, id: string) =>
    apiRequest<Department>(`/departments/${id}`, { method: "DELETE", token }),

  createDoctor: (
    token: string,
    body: {
      name: string;
      qualification: string;
      specialization: string;
      department_id: string;
      experience: string;
      biography?: string;
      clerk_user_id?: string;
      email?: string;
      phone?: string;
    }
  ) => apiRequest<Doctor>("/doctors", { method: "POST", token, body }),

  resendDoctorInvite: (token: string, doctorId: string) =>
    apiRequest<{
      mode: string;
      user: AuthUserProfile;
      invitation_id?: string;
      expires_at?: string;
      message: string;
    }>(`/doctors/${doctorId}/resend-invite`, { method: "POST", token }),

  revokeDoctorInvite: (token: string, doctorId: string) =>
    apiRequest<Doctor>(`/doctors/${doctorId}/revoke-invite`, { method: "POST", token }),

  updateDoctor: (token: string, id: string, body: Partial<Doctor>) =>
    apiRequest<Doctor>(`/doctors/${id}`, { method: "PATCH", token, body }),

  archiveDoctor: (token: string, id: string) =>
    apiRequest<Doctor>(`/doctors/${id}`, { method: "DELETE", token }),

  updateMyDoctorProfile: (
    token: string,
    body: { qualification?: string; experience?: string; biography?: string; image?: string }
  ) => apiRequest<Doctor>("/doctors/me/profile", { method: "PATCH", token, body }),

  // Media (Cloudinary signed upload)
  getMediaUploadSignature: (
    token: string,
    body: {
      purpose: "doctor_profile" | "department_image" | "hospital_gallery" | "package_illustration" | "patient_document" | "medical_attachment";
      filename: string;
      content_type: string;
      file_size: number;
    }
  ) =>
    apiRequest<{
      cloud_name: string;
      api_key: string;
      timestamp: number;
      signature: string;
      folder: string;
      public_id: string;
      resource_type: string;
      type: string;
      upload_url: string;
    }>("/media/upload-signature", { method: "POST", token, body }),

  confirmMediaUpload: (
    token: string,
    body: {
      public_id: string;
      purpose: string;
      resource_type?: "image" | "raw";
      delivery_type?: "upload" | "authenticated";
      secure_url?: string;
      bytes?: number;
      format?: string;
      width?: number;
      height?: number;
      filename?: string;
    }
  ) => apiRequest<{ id: string; secure_url: string; public_id: string }>("/media/confirm", { method: "POST", token, body }),

  // Schedules
  listSchedules: (token: string, params?: { doctor_id?: string; status?: string; page?: number; page_size?: number }) =>
    apiRequest<DoctorSchedule[]>("/schedules", { token, params }),

  createSchedule: (
    token: string,
    body: {
      doctor_id: string;
      working_days: string[];
      start_time: string;
      end_time: string;
      breaks?: { start: string; end: string }[];
      slot_duration: number;
    }
  ) => apiRequest<DoctorSchedule>("/schedules", { method: "POST", token, body }),

  getMyDoctorSchedule: (token: string) => apiRequest<DoctorSchedule>("/schedules/doctor/me", { token }),

  updateMyDoctorSchedule: (token: string, body: Partial<DoctorSchedule>) =>
    apiRequest<DoctorSchedule>("/schedules/doctor/me", { method: "PATCH", token, body }),

  updateSchedule: (token: string, id: string, body: Partial<DoctorSchedule>) =>
    apiRequest<DoctorSchedule>(`/schedules/${id}`, { method: "PATCH", token, body }),

  // Medical Records
  listMedicalRecords: (token: string, params?: { patient_id?: string; page?: number; page_size?: number }) =>
    apiRequest<MedicalRecord[]>("/medical-records", { token, params }),

  listMyMedicalRecords: (token: string, params?: { page?: number; page_size?: number }) =>
    apiRequest<MedicalRecord[]>("/medical-records/patient/me", { token, params }),

  listPatientMedicalRecords: (
    token: string,
    patientId: string,
    params?: { page?: number; page_size?: number }
  ) => apiRequest<MedicalRecord[]>(`/medical-records/patient/${patientId}`, { token, params }),

  createMedicalRecord: (
    token: string,
    body: {
      patient_id: string;
      appointment_id?: string;
      diagnosis: string;
      notes?: string;
      prescription?: string;
      vitals?: Record<string, string | number>;
    }
  ) => apiRequest<MedicalRecord>("/medical-records", { method: "POST", token, body }),

  updateMedicalRecord: (
    token: string,
    recordId: string,
    body: {
      diagnosis?: string;
      notes?: string;
      prescription?: string;
      vitals?: Record<string, string | number>;
    }
  ) => apiRequest<MedicalRecord>(`/medical-records/${recordId}`, { method: "PATCH", token, body }),

  // Notifications
  listNotifications: (token: string, params?: { unread_only?: boolean; page?: number }) =>
    apiRequest<NotificationItem[]>("/notifications", { token, params }),

  getUnreadCount: (token: string) =>
    apiRequest<{ unread_count: number }>("/notifications/unread-count", { token }),

  markNotificationRead: (token: string, id: string) =>
    apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: "PATCH", token }),

  markAllNotificationsRead: (token: string) =>
    apiRequest<{ marked_read: number }>("/notifications/read-all", { method: "POST", token }),

  // Dashboards & Reports
  getSuperAdminDashboard: (token: string) =>
    apiRequest<Record<string, unknown>>("/dashboard/super-admin", { token }),
  getAdminDashboard: (token: string) =>
    apiRequest<Record<string, unknown>>("/dashboard/admin", { token }),
  getDoctorDashboard: (token: string) =>
    apiRequest<Record<string, unknown>>("/dashboard/doctor", { token }),
  getPatientDashboard: (token: string) =>
    apiRequest<Record<string, unknown>>("/dashboard/patient", { token }),

  getAppointmentsReport: (token: string, params?: { start_date?: string; end_date?: string; status?: string }) =>
    apiRequest<{ summary: Record<string, unknown>; rows: Appointment[] }>("/reports/appointments", {
      token,
      params,
    }),
  getDoctorsReport: (token: string) =>
    apiRequest<{ rows: Record<string, unknown>[] }>("/reports/doctors", { token }),
  getDepartmentsReport: (token: string) =>
    apiRequest<{ rows: Record<string, unknown>[] }>("/reports/departments", { token }),
  getReportsOverview: (token: string, params?: { start_date?: string; end_date?: string; status?: string }) =>
    apiRequest<{
      summary: Record<string, unknown>;
      rows: Appointment[];
      doctors: Record<string, unknown>[];
      departments: Record<string, unknown>[];
    }>("/reports/overview", {
      token,
      params,
    }),

  // Users, Audit Logs, Settings (Super Admin)
  listUsers: (
    token: string,
    params?: { role?: string; status?: string; search?: string; page?: number; page_size?: number }
  ) => apiRequest<AuthUserProfile[]>("/users", { token, params }),

  updateUserRole: (token: string, userId: string, role: string) =>
    apiRequest<AuthUserProfile>(`/users/${userId}/role`, { method: "PATCH", token, body: { role } }),

  updateUserStatus: (token: string, userId: string, status: string) =>
    apiRequest<AuthUserProfile>(`/users/${userId}/status`, { method: "PATCH", token, body: { status } }),

  listAdmins: (token: string) =>
    apiRequest<AuthUserProfile[]>("/users/admins", { token }),

  inviteAdmin: (
    token: string,
    body: { name: string; email: string; phone?: string; role?: "ADMIN" | "SUPER_ADMIN" }
  ) =>
    apiRequest<{ mode: string; user: AuthUserProfile; invitation_id?: string; expires_at?: string; message: string }>(
      "/users/admins/invite",
      { method: "POST", token, body }
    ),

  resendAdminInvite: (token: string, userId: string) =>
    apiRequest<{ mode: string; user: AuthUserProfile; invitation_id?: string; expires_at?: string; message: string }>(
      `/users/admins/${userId}/resend-invite`,
      { method: "POST", token }
    ),

  revokeAdminInvite: (token: string, userId: string) =>
    apiRequest<AuthUserProfile>(`/users/admins/${userId}/revoke-invite`, {
      method: "POST",
      token,
    }),

  provisionAdmin: (
    token: string,
    body: { clerk_user_id: string; name: string; email: string; phone?: string; role: "ADMIN" | "SUPER_ADMIN" }
  ) => apiRequest<AuthUserProfile>("/users/admins", { method: "POST", token, body }),

  listAuditLogs: (
    token: string,
    params?: { action?: string; resource_type?: string; page?: number; page_size?: number }
  ) => apiRequest<AuditLogEntry[]>("/audit-logs", { token, params }),

  getSystemSettings: (token: string) =>
    apiRequest<{ id: string; setting_key: string; setting_value: unknown; category: string; updated_at?: string }[]>(
      "/settings",
      { token }
    ),

  updateSystemSettings: (
    token: string,
    settings: { setting_key: string; setting_value: unknown; category: string }[]
  ) =>
    apiRequest<Record<string, unknown>[]>("/settings", {
      method: "PATCH",
      token,
      body: { settings },
    }),
};
