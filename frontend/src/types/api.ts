export type UserRole = "SUPER_ADMIN" | "ADMIN" | "DOCTOR" | "PATIENT";

export type AppointmentStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "RESCHEDULE_REQUESTED"
  | "RESCHEDULED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW";

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
  meta: PaginationMeta | null;
}

export interface ApiErrorEnvelope {
  success: false;
  message: string;
  errors: Record<string, string[]>;
  code: string;
}

export interface RoleCapabilities {
  system_dashboard: boolean;
  manage_administrators: boolean;
  manage_doctors_departments: boolean;
  view_all_patients: boolean;
  view_assigned_patients: boolean;
  manage_own_profile: boolean;
  book_appointment: boolean;
  view_all_appointments: boolean;
  view_assigned_appointments: boolean;
  approve_reject_appointments: boolean;
  manage_schedules: boolean;
  manage_medical_records: boolean;
  view_own_records: boolean;
  analytics: boolean;
  audit_logs: boolean;
  system_settings: boolean;
}

export interface AuthUserProfile {
  id: string;
  clerk_user_id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: "ACTIVE" | "INVITED" | "PENDING" | "SUSPENDED" | "INACTIVE";
  invitation_status?: string;
  invited_at?: string;
  expires_at?: string;
  doctor_id?: string | null;
  patient_id?: string | null;
  capabilities: RoleCapabilities;
}

export interface Department {
  id: string;
  name: string;
  slug: string;
  description: string;
  long_description?: string;
  image?: string;
  icon_name?: string;
  highlights?: string[];
  equipment?: string;
  doctor_count?: number;
  status: "ACTIVE" | "ARCHIVED";
  is_demo?: boolean;
}

export interface Doctor {
  id: string;
  user_id?: string;
  email?: string;
  phone?: string;
  clerk_user_id?: string;
  account_status?: string;
  invitation_status?: string;
  invited_at?: string;
  expires_at?: string;
  invitation_mode?: string;
  onboarding_message?: string;
  doctor_code: string;
  slug: string;
  name: string;
  qualification: string;
  specialization: string;
  department_id: string;
  department_name?: string;
  department_slug?: string;
  experience: string;
  biography?: string;
  image?: string;
  is_demo?: boolean;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
}

export interface TimeSlot {
  start_time: string;
  end_time: string;
  available?: boolean;
}

export interface DoctorAvailabilityResponse {
  doctor_id: string;
  date: string;
  slot_duration?: number;
  slots: TimeSlot[];
  available_slots: TimeSlot[];
}

export interface AppointmentHistoryEntry {
  status: AppointmentStatus;
  changed_by: string;
  changed_by_role: string;
  reason: string;
  timestamp: string;
}

export interface Appointment {
  id: string;
  appointment_reference: string;
  patient_id: string;
  patient_user_id?: string;
  patient_name?: string;
  doctor_id: string;
  doctor_user_id?: string;
  doctor_name?: string;
  department_id: string;
  department_name?: string;
  date: string;
  start_time: string;
  end_time: string;
  reason: string;
  notes?: string;
  package_name?: string;
  consultation_notes?: string;
  rejection_reason?: string;
  cancellation_reason?: string;
  status: AppointmentStatus;
  history?: AppointmentHistoryEntry[];
  created_at?: string;
  updated_at?: string;
}

export interface PatientProfile {
  id: string;
  user_id: string;
  name?: string;
  email?: string;
  phone?: string;
  date_of_birth?: string | null;
  gender?: string;
  blood_group?: string;
  address?: string;
  emergency_contact?: string;
  profile_image?: string;
  account_status?: string;
}

export interface DoctorSchedule {
  id: string;
  doctor_id: string;
  working_days: string[];
  start_time: string;
  end_time: string;
  breaks: { start: string; end: string }[];
  slot_duration: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface MedicalRecord {
  id: string;
  patient_id: string;
  doctor_id: string;
  doctor_name?: string;
  appointment_id?: string;
  diagnosis?: string;
  notes?: string;
  prescription?: string;
  vitals?: Record<string, string | number>;
  attachments?: { media_id?: string; public_id: string; filename: string; content_type?: string }[];
  attachment_count?: number;
  policy_notice?: string;
  created_at?: string;
  updated_at?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  related_resource_id?: string;
  created_at?: string;
}

export interface AuditLogEntry {
  id: string;
  actor_user_id: string;
  actor_role?: string;
  action: string;
  resource_type: string;
  resource_id: string;
  timestamp: string;
  request_id?: string;
  safe_metadata?: Record<string, unknown>;
}
