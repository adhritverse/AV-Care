"""Idempotent demonstration seed script for AV Care departments, doctors, schedules, and settings."""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django

django.setup()

from core.validators import utc_now
from database.connection import get_collection, get_database
from database.indexes import ensure_indexes

DEMO_DEPARTMENTS = [
    {
        "name": "Cardiology",
        "slug": "cardiology",
        "description": "Heart diagnostics, interventional cardiology, and preventive cardiovascular care.",
        "long_description": "Comprehensive cardiovascular unit providing non-invasive diagnostics, echocardiography, rhythm monitoring, and preventive cardiac rehabilitation.",
        "image": "https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?auto=format&fit=crop&q=80&w=800",
        "icon_name": "HeartPulse",
        "highlights": ["Echocardiography & Stress Testing", "Preventive Lipid & Hypertension Clinic", "Cardiac Rehabilitation Coordination"],
        "equipment": "Digital 12-Lead ECG & 3D Echocardiography",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Neurology",
        "slug": "neurology",
        "description": "Evaluation and care for brain, spine, migraine, and peripheral nerve conditions.",
        "long_description": "Multidisciplinary neurology clinic focused on neuroimaging coordination, epilepsy management, headache clinics, and neuromuscular follow-up.",
        "image": "https://images.pexels.com/photos/7089017/pexels-photo-7089017.jpeg?auto=compress&cs=tinysrgb&w=800",
        "icon_name": "BrainCircuit",
        "highlights": ["Headache & Migraine Management", "Epilepsy & Seizure Follow-up", "Neuro-diagnostic Coordination"],
        "equipment": "High-Resolution MRI & Digital EEG",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Orthopedics",
        "slug": "orthopedics",
        "description": "Joint mobility, fracture management, sports injury care, and rehabilitation.",
        "long_description": "Integrated musculoskeletal care covering sports medicine, osteoarthritis evaluation, post-surgical physical therapy, and spine rehabilitation.",
        "image": "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&q=80&w=800",
        "icon_name": "ActivitySquare",
        "highlights": ["Sports Injury Clinic", "Joint & Spine Evaluation", "Structured Physiotherapy Plans"],
        "equipment": "Digital Orthopedic Radiography & Gait Assessment",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Pediatrics",
        "slug": "pediatrics",
        "description": "Preventive checkups, immunizations, and acute care for infants, children, and adolescents.",
        "long_description": "Family-centered pediatric clinic supporting routine growth tracking, immunization schedules, and pediatric acute consultations.",
        "image": "https://images.pexels.com/photos/1912868/pexels-photo-1912868.jpeg?auto=compress&cs=tinysrgb&w=800",
        "icon_name": "Baby",
        "highlights": ["Well-Child Growth Tracking", "Immunization Counseling", "Adolescent Primary Care"],
        "equipment": "Pediatric Vitals & Developmental Screening Suite",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Dermatology",
        "slug": "dermatology",
        "description": "Clinical skin diagnostics, allergy evaluation, and chronic dermatologic management.",
        "long_description": "Clinical dermatology unit offering mole screening, eczema and psoriasis protocols, and targeted outpatient procedures.",
        "image": "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&q=80&w=800",
        "icon_name": "Sparkle",
        "highlights": ["Digital Dermoscopy Screening", "Chronic Eczema & Psoriasis Care", "Outpatient Dermatologic Procedures"],
        "equipment": "Digital Dermoscopy Imaging",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Radiology",
        "slug": "radiology",
        "description": "Diagnostic imaging including ultrasound, X-ray, CT, and MRI reporting.",
        "long_description": "Digital imaging department providing scheduled outpatient scans and coordinated radiology reporting for clinical teams.",
        "image": "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=800",
        "icon_name": "Activity",
        "highlights": ["Digital X-Ray & Ultrasound", "Cross-Sectional CT/MRI Coordination", "Digital Report Delivery"],
        "equipment": "Multi-Slice CT & High-Frequency Ultrasound",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "Emergency Care",
        "slug": "emergency-care",
        "description": "24/7 urgent triage and acute stabilization desk for critical presentations.",
        "long_description": "Dedicated acute care triage unit coordinating rapid emergency stabilization and specialist handoff.",
        "image": "https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&q=80&w=800",
        "icon_name": "ShieldAlert",
        "highlights": ["24/7 Triage Desk", "Acute Stabilization Bays", "Direct Specialist Escalation"],
        "equipment": "Continuous Cardiac Telemetry & Resuscitation Monitoring",
        "status": "ACTIVE",
        "is_demo": True,
    },
    {
        "name": "General Medicine",
        "slug": "general-medicine",
        "description": "Internal medicine consultations, chronic condition management, and health screenings.",
        "long_description": "Primary internal medicine clinic managing hypertension, diabetes, thyroid disorders, and preventive annual wellness evaluations.",
        "image": "https://images.unsplash.com/photo-1581056771107-24ca5f033842?auto=format&fit=crop&q=80&w=800",
        "icon_name": "Thermometer",
        "highlights": ["Comprehensive Adult Primary Care", "Diabetes & Hypertension Follow-up", "Preventive Health Assessments"],
        "equipment": "Point-of-Care Metabolic & Vitals Monitoring",
        "status": "ACTIVE",
        "is_demo": True,
    },
]

DEMO_DOCTORS = [
    {
        "doctor_code": "DOC-DEMO-01",
        "slug": "dr-sarah-jenkins",
        "name": "Dr. Sarah Jenkins (Demo)",
        "qualification": "MD, Internal Medicine & Cardiology (Demo Profile)",
        "specialization": "Cardiology",
        "department_slug": "cardiology",
        "experience": "14+ Years",
        "biography": "Illustrative demonstration specialist profile focusing on preventive cardiology, hypertension, and non-invasive cardiac diagnostics.",
        "image": "/dr-image/doctor-1.png",
        "is_demo": True,
        "status": "ACTIVE",
    },
    {
        "doctor_code": "DOC-DEMO-02",
        "slug": "dr-michael-chen",
        "name": "Dr. Michael Chen (Demo)",
        "qualification": "MD, Neurology & Clinical Neurophysiology (Demo Profile)",
        "specialization": "Neurology",
        "department_slug": "neurology",
        "experience": "12+ Years",
        "biography": "Illustrative demonstration specialist profile covering headache management, neuroimaging review, and outpatient neuro-care.",
        "image": "/dr-image/doctor-2.png",
        "is_demo": True,
        "status": "ACTIVE",
    },
    {
        "doctor_code": "DOC-DEMO-03",
        "slug": "dr-aria-rodriguez",
        "name": "Dr. Aria Rodriguez (Demo)",
        "qualification": "MD, Pediatrics & Child Health (Demo Profile)",
        "specialization": "Pediatrics",
        "department_slug": "pediatrics",
        "experience": "11+ Years",
        "biography": "Illustrative demonstration specialist profile dedicated to preventive pediatric checkups, immunizations, and family counseling.",
        "image": "/dr-image/doctor-3.png",
        "is_demo": True,
        "status": "ACTIVE",
    },
    {
        "doctor_code": "DOC-DEMO-04",
        "slug": "dr-david-vance",
        "name": "Dr. David Vance (Demo)",
        "qualification": "MS, Orthopedic Surgery & Rehabilitation (Demo Profile)",
        "specialization": "Orthopedics",
        "department_slug": "orthopedics",
        "experience": "16+ Years",
        "biography": "Illustrative demonstration specialist profile focused on joint preservation, sports injuries, and orthopedic rehabilitation.",
        "image": "/dr-image/doctor-4.png",
        "is_demo": True,
        "status": "ACTIVE",
    },
]


def seed_all() -> dict[str, int]:
    db = get_database()
    ensure_indexes(db)
    now = utc_now()

    depts_col = get_collection("departments")
    dept_map: dict[str, str] = {}
    dept_inserted = 0
    for dept in DEMO_DEPARTMENTS:
        existing = depts_col.find_one({"slug": dept["slug"]})
        if existing:
            dept_map[dept["slug"]] = str(existing["_id"])
        else:
            res = depts_col.insert_one({**dept, "created_at": now, "updated_at": now})
            dept_map[dept["slug"]] = str(res.inserted_id)
            dept_inserted += 1

    doctors_col = get_collection("doctors")
    schedules_col = get_collection("doctor_schedules")
    doc_inserted = 0
    for doc in DEMO_DOCTORS:
        dept_slug = doc["department_slug"]
        dept_id = dept_map.get(dept_slug, "")
        dept_doc = depts_col.find_one({"slug": dept_slug})
        existing = doctors_col.find_one({"slug": doc["slug"]})
        if existing:
            doc_id = str(existing["_id"])
        else:
            payload = {
                **doc,
                "user_id": "",
                "department_id": dept_id,
                "department_name": dept_doc["name"] if dept_doc else "",
                "created_at": now,
                "updated_at": now,
            }
            res = doctors_col.insert_one(payload)
            doc_id = str(res.inserted_id)
            doc_inserted += 1

        if not schedules_col.find_one({"doctor_id": doc_id, "status": "ACTIVE"}):
            schedules_col.insert_one(
                {
                    "doctor_id": doc_id,
                    "working_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
                    "start_time": "09:00",
                    "end_time": "17:00",
                    "breaks": [{"start": "13:00", "end": "14:00"}],
                    "slot_duration": 30,
                    "effective_from": None,
                    "effective_to": None,
                    "status": "ACTIVE",
                    "created_at": now,
                    "updated_at": now,
                }
            )

    settings_col = get_collection("system_settings")
    defaults = [
        ("hospital_name", "AV Care", "general"),
        ("support_email", "care@avcare.health", "contact"),
        ("emergency_phone", "+91 9926961969", "contact"),
        ("appointment_slot_duration_minutes", 30, "scheduling"),
    ]
    for key, val, cat in defaults:
        if not settings_col.find_one({"setting_key": key}):
            settings_col.insert_one(
                {
                    "setting_key": key,
                    "setting_value": val,
                    "category": cat,
                    "updated_by": "seed",
                    "created_at": now,
                    "updated_at": now,
                }
            )

    return {"departments_inserted": dept_inserted, "doctors_inserted": doc_inserted}


if __name__ == "__main__":
    result = seed_all()
    print("Seed completed:", result)
