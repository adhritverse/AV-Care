"""Department serializers."""
from rest_framework import serializers


class DepartmentCreateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120)
    slug = serializers.SlugField(max_length=120, required=False, allow_blank=True)
    description = serializers.CharField(min_length=10, max_length=500)
    long_description = serializers.CharField(max_length=3000, required=False, allow_blank=True, default="")
    image = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    highlights = serializers.ListField(child=serializers.CharField(max_length=200), required=False, default=list)
    equipment = serializers.CharField(max_length=400, required=False, allow_blank=True, default="")
    icon_name = serializers.CharField(max_length=60, required=False, allow_blank=True, default="HeartPulse")
    status = serializers.ChoiceField(choices=["ACTIVE", "ARCHIVED"], default="ACTIVE")


class DepartmentUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, required=False)
    description = serializers.CharField(min_length=10, max_length=500, required=False)
    long_description = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    image = serializers.CharField(max_length=500, required=False, allow_blank=True)
    highlights = serializers.ListField(child=serializers.CharField(max_length=200), required=False)
    equipment = serializers.CharField(max_length=400, required=False, allow_blank=True)
    icon_name = serializers.CharField(max_length=60, required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=["ACTIVE", "ARCHIVED"], required=False)
