"""Doctor serializers."""
from rest_framework import serializers


class DoctorCreateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120)
    slug = serializers.SlugField(max_length=120, required=False, allow_blank=True)
    doctor_code = serializers.CharField(min_length=3, max_length=30, required=False, allow_blank=True)
    user_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    clerk_user_id = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    qualification = serializers.CharField(min_length=2, max_length=200)
    specialization = serializers.CharField(min_length=2, max_length=120)
    department_id = serializers.CharField(min_length=4, max_length=64)
    experience = serializers.CharField(max_length=60)
    biography = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    image = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    is_demo = serializers.BooleanField(required=False, default=False)
    status = serializers.ChoiceField(choices=["ACTIVE", "INACTIVE", "ARCHIVED"], default="ACTIVE")


class DoctorUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, required=False)
    qualification = serializers.CharField(min_length=2, max_length=200, required=False)
    specialization = serializers.CharField(min_length=2, max_length=120, required=False)
    department_id = serializers.CharField(min_length=4, max_length=64, required=False)
    experience = serializers.CharField(max_length=60, required=False)
    biography = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    image = serializers.CharField(max_length=500, required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=["ACTIVE", "INACTIVE", "ARCHIVED"], required=False)


class DoctorSelfProfileSerializer(serializers.Serializer):
    qualification = serializers.CharField(min_length=2, max_length=200, required=False)
    experience = serializers.CharField(max_length=60, required=False)
    biography = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    image = serializers.CharField(max_length=500, required=False, allow_blank=True)
