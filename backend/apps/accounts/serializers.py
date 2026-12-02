"""Account and user management serializers."""
from rest_framework import serializers
from core.authentication import ROLE_ADMIN, ROLE_DOCTOR, ROLE_PATIENT, ROLE_SUPER_ADMIN


class SelfProfileUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)


class AdminUserUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)


class UserStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ACTIVE", "SUSPENDED", "INACTIVE"])


class UserRoleUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR, ROLE_PATIENT])


class ProvisionAdminSerializer(serializers.Serializer):
    clerk_user_id = serializers.CharField(min_length=4, max_length=128, required=False, allow_blank=True, default="")
    name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    role = serializers.ChoiceField(choices=[ROLE_ADMIN, ROLE_SUPER_ADMIN], default=ROLE_ADMIN)


class InviteAdminSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    role = serializers.ChoiceField(choices=[ROLE_ADMIN, ROLE_SUPER_ADMIN], default=ROLE_ADMIN)
