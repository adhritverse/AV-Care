import { z } from "zod";

export const contactFormSchema = z.object({
  name: z.string().min(2, "Please enter your full name"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().max(30).optional().or(z.literal("")),
  subject: z.string().min(3, "Please provide a short subject"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export const appointmentBookingSchema = z.object({
  department_id: z.string().min(1, "Please select a department"),
  doctor_id: z.string().min(1, "Please select a specialist"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a valid date"),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please select an available time slot"),
  reason: z.string().min(3, "Please briefly describe the reason for your visit"),
  notes: z.string().max(1000).optional().or(z.literal("")),
  package_name: z.string().max(120).optional().or(z.literal("")),
});

export const patientProfileSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  phone: z.string().max(30).optional().or(z.literal("")),
  date_of_birth: z.string().optional().nullable(),
  gender: z.enum(["", "MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]).optional(),
  blood_group: z.string().max(10).optional().or(z.literal("")),
  address: z.string().max(400).optional().or(z.literal("")),
  emergency_contact: z.string().max(120).optional().or(z.literal("")),
});

export const medicalRecordSchema = z.object({
  patient_id: z.string().min(1, "Patient ID is required"),
  appointment_id: z.string().optional().or(z.literal("")),
  diagnosis: z.string().min(2, "Diagnosis summary is required"),
  notes: z.string().max(5000).optional().or(z.literal("")),
  prescription: z.string().max(3000).optional().or(z.literal("")),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
export type AppointmentBookingValues = z.infer<typeof appointmentBookingSchema>;
export type PatientProfileValues = z.infer<typeof patientProfileSchema>;
export type MedicalRecordValues = z.infer<typeof medicalRecordSchema>;
