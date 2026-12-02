"""Medical records serializers."""
from rest_framework import serializers


class AttachmentSerializer(serializers.Serializer):
    media_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    public_id = serializers.CharField(max_length=255)
    filename = serializers.CharField(max_length=255)
    content_type = serializers.CharField(max_length=120, required=False, default="application/pdf")


class MedicalRecordCreateSerializer(serializers.Serializer):
    patient_id = serializers.CharField(max_length=64)
    appointment_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    diagnosis = serializers.CharField(min_length=2, max_length=1000)
    notes = serializers.CharField(max_length=5000, required=False, allow_blank=True, default="")
    prescription = serializers.CharField(max_length=3000, required=False, allow_blank=True, default="")
    vitals = serializers.DictField(required=False, default=dict)
    attachments = AttachmentSerializer(many=True, required=False, default=list)


class MedicalRecordUpdateSerializer(serializers.Serializer):
    diagnosis = serializers.CharField(min_length=2, max_length=1000, required=False)
    notes = serializers.CharField(max_length=5000, required=False, allow_blank=True)
    prescription = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    vitals = serializers.DictField(required=False)
    attachments = AttachmentSerializer(many=True, required=False)
