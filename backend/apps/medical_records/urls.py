"""Medical records URL routes (SRS 9.9)."""
from django.urls import path
from apps.medical_records.views import (
    MedicalRecordDetailView,
    MedicalRecordListCreateView,
    PatientMedicalRecordsByIdView,
    PatientMyMedicalRecordsView,
)

urlpatterns = [
    path("medical-records", MedicalRecordListCreateView.as_view(), name="medical-record-list-create"),
    path("medical-records/patient/me", PatientMyMedicalRecordsView.as_view(), name="medical-record-patient-me"),
    path("medical-records/patient/<str:patient_id>", PatientMedicalRecordsByIdView.as_view(), name="medical-record-patient-by-id"),
    path("medical-records/<str:record_id>", MedicalRecordDetailView.as_view(), name="medical-record-detail"),
]
