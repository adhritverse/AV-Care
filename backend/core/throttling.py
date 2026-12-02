"""Custom DRF throttle classes for sensitive endpoints."""
from rest_framework.throttling import SimpleRateThrottle


class BookingRateThrottle(SimpleRateThrottle):
    scope = "booking"

    def get_cache_key(self, request, view):
        user = getattr(request, "user", None)
        if user and getattr(user, "is_authenticated", False):
            ident = user.id
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class AuthSyncRateThrottle(SimpleRateThrottle):
    scope = "auth_sync"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class PublicContactRateThrottle(SimpleRateThrottle):
    scope = "public_contact"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
