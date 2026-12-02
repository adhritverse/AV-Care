export interface HealthPackage {
  slug: string;
  name: string;
  tierLabel: string;
  summary: string;
  eligibility: string;
  durationEstimate: string;
  includedServices: string[];
  highlighted?: boolean;
}

export interface FAQItem {
  category: "Appointments" | "Medical Records" | "Doctors & Visits" | "Platform & Privacy";
  question: string;
  answer: string;
}

export const HOSPITAL_INFO = {
  brandName: "AV Care",
  operator: "VyorAI Healthcare Platform",
  campusName: "AV Care Medical Campus",
  addressLine1: "Adhritverse Technologies",
  addressLine2: "Indore, Madhya Pradesh, India",
  phoneDisplay: "+91 9926961969",
  phoneHref: "tel:9926961969",
  email: "care@avcare.health",
  mapUrl: "https://maps.google.com/?q=Adhritverse+technologies+Indore",
  hours: {
    emergency: "24/7 Urgent Triage Desk",
    outpatient: "Mon – Sat, 09:00 AM – 05:00 PM",
    diagnostics: "Mon – Sat, 07:30 AM – 08:00 PM",
  },
};

export const HEALTH_PACKAGES: HealthPackage[] = [
  {
    slug: "preventive-baseline",
    name: "Preventive Baseline Checkup",
    tierLabel: "Annual Screening",
    summary: "Structured annual evaluation covering blood panels, ECG, and primary physician review.",
    eligibility: "Adults 18+ seeking an annual preventive health baseline.",
    durationEstimate: "2 – 3 hours (single morning visit)",
    includedServices: [
      "Complete Blood Count (CBC) & Fasting Glucose",
      "Lipid & Metabolic Baseline Panel",
      "12-Lead Resting ECG",
      "Urine Routine Evaluation",
      "General Medicine Physician Consultation",
    ],
  },
  {
    slug: "comprehensive-organ-panel",
    name: "Comprehensive Health Evaluation",
    tierLabel: "Most Requested",
    highlighted: true,
    summary: "Extended metabolic, thyroid, liver, kidney, and imaging review with specialist follow-up.",
    eligibility: "Adults 30+ or patients managing chronic metabolic or cardiovascular risk factors.",
    durationEstimate: "Half-day coordinated diagnostic visit",
    includedServices: [
      "All Preventive Baseline Checkup items",
      "Liver Function (LFT) & Kidney Function (KFT) Panels",
      "Thyroid Profile (T3, T4, TSH) & HbA1c",
      "Chest X-Ray & Abdominal Ultrasound",
      "Senior Consultant Review & Follow-up Plan",
    ],
  },
  {
    slug: "cardio-neuro-executive",
    name: "Cardio & Neuro Wellness Screening",
    tierLabel: "Specialist Panel",
    summary: "Focused cardiovascular and neurological preventive workup with coordinated specialist consultations.",
    eligibility: "Adults 40+ or individuals with family history of cardiac or cerebrovascular conditions.",
    durationEstimate: "Scheduled full-morning clinical pathway",
    includedServices: [
      "All Comprehensive Health Evaluation panels",
      "Echocardiography & Cardiac Risk Stratification",
      "Cardiology Specialist Consultation",
      "Neurology Preventive Assessment",
      "Digital Medical Record Summary in Patient Portal",
    ],
  },
];

export const FAQ_ITEMS: FAQItem[] = [
  {
    category: "Appointments",
    question: "How do I book an appointment online?",
    answer:
      "Sign in to your AV Care account, select a clinical department and doctor, choose an available date and time slot, and submit your visit reason. You will immediately receive a unique AVC reference number while our desk reviews and confirms the slot.",
  },
  {
    category: "Appointments",
    question: "Can two patients accidentally reserve the same time slot?",
    answer:
      "No. AV Care enforces atomic database-level slot reservations on the backend so an active doctor time slot can only be held by one appointment at a time.",
  },
  {
    category: "Appointments",
    question: "How do cancellations and rescheduling work?",
    answer:
      "From your Patient Dashboard, you can cancel eligible appointments (which immediately frees the reserved slot) or request a reschedule to another open slot. If a reschedule slot is unavailable, your original appointment remains intact.",
  },
  {
    category: "Medical Records",
    question: "Who can view my medical records and attachments?",
    answer:
      "Medical records are strictly restricted to you and the doctors assigned to your care. Administrative staff cannot browse clinical diagnoses or private medical attachments, and private documents use authenticated delivery.",
  },
  {
    category: "Medical Records",
    question: "Where do I download or inspect my consultation notes?",
    answer:
      "Once a doctor completes your consultation and records notes, they appear under Medical Records in your Patient Dashboard.",
  },
  {
    category: "Doctors & Visits",
    question: "Are online payments required to book an appointment?",
    answer:
      "No. AV Care does not collect online payments or process payment cards on the platform. Appointments and health package enquiries are scheduled directly with the hospital desk.",
  },
  {
    category: "Platform & Privacy",
    question: "How is account security handled?",
    answer:
      "Authentication and session management are handled through Clerk, and every API request is verified server-side with role-based access control (RBAC) in Django.",
  },
];

export const ROLE_DASHBOARD_PATH: Record<string, string> = {
  SUPER_ADMIN: "/superadmin/dashboard",
  ADMIN: "/admin/dashboard",
  DOCTOR: "/doctor/dashboard",
  PATIENT: "/patient/dashboard",
};
