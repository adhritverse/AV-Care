"""Appointment serializers."""
from rest_framework import serializers


class AppointmentCreateSerializer(serializers.Serializer):
    department_id = serializers.CharField(max_length=120)
    doctor_id = serializers.CharField(max_length=120)
    patient_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    date = serializers.RegexField(regex=r"^\d{4}-\d{2}-\d{2}$")
    start_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")
    reason = serializers.CharField(min_length=3, max_length=1000)
    notes = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    package_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class AppointmentActionReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=3, max_length=500, required=False, allow_blank=True, default="")


class AppointmentRejectSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=3, max_length=500)


class AppointmentRescheduleSerializer(serializers.Serializer):
    date = serializers.RegexField(regex=r"^\d{4}-\d{2}-\d{2}$")
    start_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class AppointmentCompleteSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["COMPLETED", "NO_SHOW"], default="COMPLETED")
    consultation_notes = serializers.CharField(max_length=3000, required=False, allow_blank=True, default="")
    diagnosis = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class AppointmentPatchSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=3, max_length=1000, required=False)
    notes = serializers.CharField(max_length=1000, required=False, allow_blank=True)
