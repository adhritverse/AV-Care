"""Transactional email adapter supporting Resend API and configurable Django SMTP."""
import logging
from typing import Optional
import requests
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger("av_care")


def send_transactional_email(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: Optional[str] = None,
) -> dict[str, str]:
    """Send an email via Resend when configured, or fall back to Django SMTP/console backend."""
    if not to_email:
        return {"status": "skipped", "reason": "missing_recipient"}

    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@avcare.health")
    resend_key = getattr(settings, "RESEND_API_KEY", "")
    email_backend = getattr(settings, "EMAIL_BACKEND", "")
    email_host = getattr(settings, "EMAIL_HOST", "")

    if resend_key:
        try:
            resp = requests.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": from_email,
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                    **({"html": html_body} if html_body else {}),
                },
                timeout=8,
            )
            if 200 <= resp.status_code < 300:
                return {"status": "sent", "provider": "resend"}
            logger.warning("Resend delivery failed status=%s", resp.status_code)
            return {"status": "failed", "provider": "resend"}
        except requests.RequestException as exc:
            logger.warning("Resend request error: %s", type(exc).__name__)
            return {"status": "failed", "provider": "resend"}

    # Skip dead localhost SMTP connects when SMTP backend is selected without an EMAIL_HOST
    if email_backend == "django.core.mail.backends.smtp.EmailBackend" and not email_host:
        return {"status": "skipped", "provider": "smtp_not_configured"}

    try:
        send_mail(
            subject=subject,
            message=text_body,
            from_email=from_email,
            recipient_list=[to_email],
            html_message=html_body,
            fail_silently=False,
        )
        return {"status": "sent", "provider": "django_email"}
    except Exception as exc:
        logger.warning("SMTP email error: %s", type(exc).__name__)
        return {"status": "failed", "provider": "django_email"}
