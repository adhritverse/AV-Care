"""Schedule serializers."""
from rest_framework import serializers


class BreakPeriodSerializer(serializers.Serializer):
    start = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")
    end = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")


class ScheduleCreateSerializer(serializers.Serializer):
    doctor_id = serializers.CharField(max_length=64)
    working_days = serializers.ListField(
        child=serializers.ChoiceField(choices=["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]),
        min_length=1,
    )
    start_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")
    end_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$")
    breaks = BreakPeriodSerializer(many=True, required=False, default=list)
    slot_duration = serializers.IntegerField(min_value=10, max_value=120, default=30)
    effective_from = serializers.CharField(required=False, allow_null=True, allow_blank=True, default=None)
    effective_to = serializers.CharField(required=False, allow_null=True, allow_blank=True, default=None)
    status = serializers.ChoiceField(choices=["ACTIVE", "INACTIVE"], default="ACTIVE")


class ScheduleUpdateSerializer(serializers.Serializer):
    working_days = serializers.ListField(
        child=serializers.ChoiceField(choices=["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]),
        min_length=1,
        required=False,
    )
    start_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$", required=False)
    end_time = serializers.RegexField(regex=r"^([01]\d|2[0-3]):[0-5]\d$", required=False)
    breaks = BreakPeriodSerializer(many=True, required=False)
    slot_duration = serializers.IntegerField(min_value=10, max_value=120, required=False)
    status = serializers.ChoiceField(choices=["ACTIVE", "INACTIVE"], required=False)
