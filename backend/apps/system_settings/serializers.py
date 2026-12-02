"""Serializers for system settings and contact form."""
from rest_framework import serializers


class SettingItemSerializer(serializers.Serializer):
    setting_key = serializers.CharField(max_length=100)
    setting_value = serializers.JSONField()
    category = serializers.CharField(max_length=60, default="general")


class SettingsBulkUpdateSerializer(serializers.Serializer):
    settings = SettingItemSerializer(many=True)


class ContactInquirySerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    subject = serializers.CharField(min_length=3, max_length=160)
    message = serializers.CharField(min_length=10, max_length=2000)
