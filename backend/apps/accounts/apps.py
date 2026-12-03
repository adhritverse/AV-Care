"""Accounts app configuration with non-blocking Clerk JWKS cache warmup."""
from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.accounts"

    def ready(self) -> None:
        from core.authentication import warm_jwks_cache_async

        warm_jwks_cache_async()
