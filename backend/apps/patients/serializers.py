"""Patient serializers."""
from rest_framework import serializers


class PatientCreateSerializer(serializers.Serializer):
    clerk_user_id = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")
    name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    date_of_birth = serializers.CharField(max_length=20, required=False, allow_null=True, allow_blank=True, default=None)
    gender = serializers.ChoiceField(choices=["", "MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"], required=False, default="")
    blood_group = serializers.CharField(max_length=10, required=False, allow_blank=True, default="")
    address = serializers.CharField(max_length=400, required=False, allow_blank=True, default="")
    emergency_contact = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class PatientUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    date_of_birth = serializers.CharField(max_length=20, required=False, allow_null=True, allow_blank=True)
    gender = serializers.ChoiceField(choices=["", "MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"], required=False)
    blood_group = serializers.CharField(max_length=10, required=False, allow_blank=True)
    address = serializers.CharField(max_length=400, required=False, allow_blank=True)
    emergency_contact = serializers.CharField(max_length=120, required=False, allow_blank=True)
    profile_image = serializers.CharField(max_length=500, required=False, allow_blank=True)
