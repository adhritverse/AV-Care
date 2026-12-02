"""Media upload and confirmation serializers."""
from rest_framework import serializers

ALLOWED_PURPOSES = [
    "doctor_profile",
    "department_image",
    "hospital_gallery",
    "package_illustration",
    "patient_document",
    "medical_attachment",
]

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
}


class MediaUploadSignatureSerializer(serializers.Serializer):
    purpose = serializers.ChoiceField(choices=ALLOWED_PURPOSES)
    filename = serializers.CharField(min_length=1, max_length=255)
    content_type = serializers.ChoiceField(choices=sorted(ALLOWED_CONTENT_TYPES))
    file_size = serializers.IntegerField(min_value=1, max_value=10 * 1024 * 1024)  # 10 MB max


class MediaConfirmSerializer(serializers.Serializer):
    public_id = serializers.CharField(min_length=3, max_length=255)
    purpose = serializers.ChoiceField(choices=ALLOWED_PURPOSES)
    resource_type = serializers.ChoiceField(choices=["image", "raw"], default="image")
    delivery_type = serializers.ChoiceField(choices=["upload", "authenticated"], default="upload")
    secure_url = serializers.URLField(max_length=1000, required=False, allow_blank=True, default="")
    bytes = serializers.IntegerField(min_value=1, required=False, default=0)
    format = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    width = serializers.IntegerField(min_value=0, required=False, default=0)
    height = serializers.IntegerField(min_value=0, required=False, default=0)
    filename = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
