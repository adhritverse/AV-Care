"""Request ID correlation, timing, and security headers middleware."""
import time
import uuid
from django.utils.deprecation import MiddlewareMixin
from core.logging import set_request_id


class RequestIDMiddleware(MiddlewareMixin):
    """Attach a unique correlation ID and lightweight Server-Timing metric to every response."""

    def process_request(self, request):
        request._start_perf = time.perf_counter()
        incoming = request.headers.get("X-Request-ID")
        req_id = incoming.strip()[:64] if incoming and incoming.strip() else str(uuid.uuid4())
        request.request_id = req_id
        set_request_id(req_id)

    def process_response(self, request, response):
        req_id = getattr(request, "request_id", None)
        if req_id:
            response["X-Request-ID"] = req_id
        start = getattr(request, "_start_perf", None)
        if start is not None:
            dur_ms = (time.perf_counter() - start) * 1000.0
            response["Server-Timing"] = f"app;dur={dur_ms:.1f}"
        return response


class SecurityHeadersMiddleware(MiddlewareMixin):
    """Add defensive security headers to API responses."""

    def process_response(self, request, response):
        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault("X-Frame-Options", "DENY")
        response.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        if request.path.startswith("/api/v1/medical-records") or request.path.startswith("/api/v1/auth"):
            response["Cache-Control"] = "no-store"
        return response
